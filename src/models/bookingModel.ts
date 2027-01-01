import type { ITask } from "pg-promise";
import db from "../db/connection.js";

export interface TicketPurchaseRow {
  id: string;
  event_id: string;
  price: string;
  quantity: number;
  starts_at: Date;
  sold_quantity: string;
}

export async function findTicketForPurchase(
  transaction: ITask<{}>,
  ticketId: string,
): Promise<TicketPurchaseRow | null> {
  const ticket = await transaction.oneOrNone<
    Omit<TicketPurchaseRow, "sold_quantity">
  >(
    `
    SELECT
      t.id,
      t.event_id,
      t.price,
      t.quantity,
      e.starts_at

    FROM tickets t

    INNER JOIN events e
      ON e.id = t.event_id

    WHERE t.id = $1

    FOR UPDATE OF t
    `,
    [ticketId],
  );

  if (!ticket) {
    return null;
  }

  const sales = await transaction.one<{ sold_quantity: string }>(
    `
    SELECT
      COALESCE(SUM(bi.quantity), 0) AS sold_quantity

    FROM booking_items bi

    INNER JOIN bookings b
      ON b.id = bi.booking_id

    WHERE bi.ticket_id = $1
      AND b.status = 'confirmed'
    `,
    [ticketId],
  );

  return {
    ...ticket,
    sold_quantity: sales.sold_quantity,
  };
}

export interface BookingRow {
  id: string;
  user_id: string;
  total_price: string;
  status: "confirmed" | "cancelled";
  created_at: Date;
}

export async function createBooking(
  transaction: ITask<{}>,
  userId: string,
  totalPrice: number,
): Promise<BookingRow> {
  return transaction.one<BookingRow>(
    `
    INSERT INTO bookings (
      user_id,
      total_price,
      status
    )
    VALUES ($1, $2, 'confirmed')
    RETURNING
      id,
      user_id,
      total_price,
      status,
      created_at
    `,
    [userId, totalPrice],
  );
}

export interface BookingItemRow {
  id: string;
  booking_id: string;
  ticket_id: string;
  quantity: number;
  unit_price: string;
}

export async function createBookingItem(
  transaction: ITask<{}>,
  bookingId: string,
  ticketId: string,
  quantity: number,
  unitPrice: string,
): Promise<BookingItemRow> {
  return transaction.one<BookingItemRow>(
    `
    INSERT INTO booking_items (
      booking_id,
      ticket_id,
      quantity,
      unit_price
    )
    VALUES ($1, $2, $3, $4)
    RETURNING
      id,
      booking_id,
      ticket_id,
      quantity,
      unit_price
    `,
    [bookingId, ticketId, quantity, unitPrice],
  );
}

export interface BookingHistoryRow {
  booking_id: string;
  user_id: string;
  total_price: string;
  status: "confirmed" | "cancelled";
  created_at: Date;
  cancelled_at: Date | null;

  event_id: string;
  event_title: string;
  event_description: string | null;
  starts_at: Date;

  venue_id: string;
  venue_name: string;
  city: string;

  ticket_id: string;
  ticket_name: string;
  quantity: number;
  unit_price: string;
}

export async function findBookingsByUserId(
  userId: string,
): Promise<BookingHistoryRow[]> {
  return db.manyOrNone<BookingHistoryRow>(
    `
    SELECT
      b.id AS booking_id,
      b.user_id,
      b.total_price,
      b.status,
      b.created_at,
      b.cancelled_at,

      e.id AS event_id,
      e.title AS event_title,
      e.description AS event_description,
      e.starts_at,

      v.id AS venue_id,
      v.name AS venue_name,
      v.city,

      t.id AS ticket_id,
      t.name AS ticket_name,
      bi.quantity,
      bi.unit_price

    FROM bookings b

    INNER JOIN booking_items bi
      ON bi.booking_id = b.id

    INNER JOIN tickets t
      ON t.id = bi.ticket_id

    INNER JOIN events e
      ON e.id = t.event_id

    INNER JOIN venues v
      ON v.id = e.venue_id

    WHERE b.user_id = $1

    ORDER BY b.created_at DESC, b.id ASC, t.id ASC
    `,
    [userId],
  );
}

export interface BookingCancellationRow {
  id: string;
  user_id: string;
  total_price: string;
  status: "confirmed" | "cancelled";
  starts_at: Date | null;
}

export async function findBookingForCancellation(
  transaction: ITask<{}>,
  bookingId: string,
): Promise<BookingCancellationRow | null> {
  return transaction.oneOrNone<BookingCancellationRow>(
    `
    SELECT
      b.id,
      b.user_id,
      b.total_price,
      b.status,

      (
        SELECT MIN(e.starts_at)
        FROM booking_items bi

        INNER JOIN tickets t
          ON t.id = bi.ticket_id

        INNER JOIN events e
          ON e.id = t.event_id

        WHERE bi.booking_id = b.id
      ) AS starts_at

    FROM bookings b

    WHERE b.id = $1

    FOR UPDATE OF b
    `,
    [bookingId],
  );
}

export interface CancelledBookingRow {
  id: string;
  status: "cancelled";
  total_price: string;
  cancelled_at: Date;
}

export async function cancelBookingById(
  transaction: ITask<{}>,
  bookingId: string,
): Promise<CancelledBookingRow> {
  return transaction.one<CancelledBookingRow>(
    `
    UPDATE bookings

    SET
      status = 'cancelled',
      cancelled_at = clock_timestamp()

    WHERE id = $1
      AND status = 'confirmed'

    RETURNING
      id,
      status,
      total_price,
      cancelled_at
    `,
    [bookingId],
  );
}
