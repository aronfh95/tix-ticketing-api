import db from "../db/connection.js";
import type { EventQuery } from "../schemas/eventSchema.js";

export interface EventRow {
  id: string;
  title: string;
  description: string | null;
  starts_at: Date;

  venue_id: string;
  venue_name: string;
  city: string;

  category_id: string;
  category_name: string;

  min_price: string | null;
  available_tickets: string;
  popularity: string;
}

export interface EventDetailsRow {
  id: string;
  title: string;
  description: string | null;
  starts_at: Date;

  venue_id: string;
  venue_name: string;
  venue_address: string;
  venue_city: string;
  venue_capacity: number;

  category_id: string;
  category_name: string;
}

export interface EventTicketRow {
  id: string;
  name: string;
  price: string;
  available_tickets: string;
}

export async function findUpcomingEvents(
  query: EventQuery,
): Promise<EventRow[]> {
  return db.manyOrNone<EventRow>(
    `
    SELECT
      e.id,
      e.title,
      e.description,
      e.starts_at,

      v.id AS venue_id,
      v.name AS venue_name,
      v.city,

      c.id AS category_id,
      c.name AS category_name,

      ticket_stats.min_price,
      GREATEST(
        COALESCE(ticket_stats.available_tickets, 0)
        - COALESCE(sales_stats.popularity, 0),
        0
        ) AS available_tickets,
      COALESCE(sales_stats.popularity, 0) AS popularity

    FROM events e

    INNER JOIN venues v
      ON e.venue_id = v.id

    INNER JOIN categories c
      ON e.category_id = c.id

    LEFT JOIN (
      SELECT
        event_id,
        MIN(price) AS min_price,
        SUM(quantity) AS available_tickets

      FROM tickets

      GROUP BY event_id
    ) ticket_stats
      ON ticket_stats.event_id = e.id

    LEFT JOIN (
      SELECT
        t.event_id,
        SUM(bi.quantity) AS popularity

      FROM booking_items bi

      INNER JOIN bookings b
        ON bi.booking_id = b.id

      INNER JOIN tickets t
        ON bi.ticket_id = t.id

      WHERE b.status = 'confirmed'

      GROUP BY t.event_id
    ) sales_stats
      ON sales_stats.event_id = e.id

    WHERE e.starts_at > NOW()
    AND ($1::text IS NULL OR LOWER(c.name) = LOWER($1::text))
    AND ($2::text IS NULL OR LOWER(v.city) = LOWER($2::text))
    AND ($3::uuid IS NULL OR e.venue_id = $3::uuid)
    AND ($4::timestamptz IS NULL OR e.starts_at >= $4::timestamptz)
    AND ($5::timestamptz IS NULL OR e.starts_at <= $5::timestamptz)

    ORDER BY
    CASE WHEN $6::text = 'date' AND $7::text = 'asc'
    THEN e.starts_at END ASC,
    CASE WHEN $6::text = 'date' AND $7::text = 'desc'
    THEN e.starts_at END DESC,
    CASE WHEN $6::text = 'price' AND $7::text = 'asc'
    THEN ticket_stats.min_price END ASC NULLS LAST,
    CASE WHEN $6::text = 'price' AND $7::text = 'desc'
    THEN ticket_stats.min_price END DESC NULLS LAST,
    CASE WHEN $6::text = 'popularity' AND $7::text = 'asc'
    THEN COALESCE(sales_stats.popularity, 0) END ASC,
    CASE WHEN $6::text = 'popularity' AND $7::text = 'desc'
    THEN COALESCE(sales_stats.popularity, 0) END DESC,
    e.id ASC
    `,
    [
      query.category ?? null,
      query.city ?? null,
      query.venue ?? null,
      query.startDate ?? null,
      query.endDate ?? null,
      query.sortBy,
      query.sortOrder,
    ],
  );
}

export async function findEventById(
  id: string,
): Promise<EventDetailsRow | null> {
  return db.oneOrNone<EventDetailsRow>(
    `
    SELECT
      e.id,
      e.title,
      e.description,
      e.starts_at,

      v.id AS venue_id,
      v.name AS venue_name,
      v.address AS venue_address,
      v.city AS venue_city,
      v.capacity AS venue_capacity,

      c.id AS category_id,
      c.name AS category_name

    FROM events e

    INNER JOIN venues v
      ON e.venue_id = v.id

    INNER JOIN categories c
      ON e.category_id = c.id

    WHERE e.id = $1
    `,
    [id],
  );
}

export async function findEventTickets(
  eventId: string,
): Promise<EventTicketRow[]> {
  return db.manyOrNone<EventTicketRow>(
    `
    SELECT
      t.id,
      t.name,
      t.price,

      GREATEST(
        t.quantity - COALESCE(sales.sold_quantity, 0),
        0
      ) AS available_tickets

    FROM tickets t

    LEFT JOIN (
      SELECT
        bi.ticket_id,
        SUM(bi.quantity) AS sold_quantity

      FROM booking_items bi

      INNER JOIN bookings b
        ON bi.booking_id = b.id

      WHERE b.status = 'confirmed'

      GROUP BY bi.ticket_id
    ) sales
      ON sales.ticket_id = t.id

    WHERE t.event_id = $1

    ORDER BY t.price ASC, t.id ASC
    `,
    [eventId],
  );
}
