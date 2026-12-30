import type { ITask } from "pg-promise";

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
