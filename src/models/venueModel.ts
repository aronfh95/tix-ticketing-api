import db from "../db/connection.js";

export interface VenueRow {
  id: string;
  name: string;
  address: string;
  city: string;
  capacity: number;
}

export interface VenueEventRow {
  id: string;
  title: string;
  starts_at: Date;
}

export async function findVenueById(id: string): Promise<VenueRow | null> {
  return db.oneOrNone<VenueRow>(
    `SELECT
      id,
      name,
      address,
      city,
      capacity
    FROM venues
    WHERE id = $1`,
    [id],
  );
}

export async function findUpcomingEventsByVenueId(
  venueId: string,
): Promise<VenueEventRow[]> {
  return db.manyOrNone<VenueEventRow>(
    `SELECT
      id,
      title,
      starts_at
    FROM events
    WHERE venue_id = $1
      AND starts_at > NOW()
    ORDER BY starts_at ASC, id ASC`,
    [venueId],
  );
}
