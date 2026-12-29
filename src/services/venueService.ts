import {
  findVenueById,
  findUpcomingEventsByVenueId,
} from "../models/venueModel.js";
import type { VenueDetails } from "../types/venueTypes.js";

export async function getVenueById(id: string): Promise<VenueDetails | null> {
  const venue = await findVenueById(id);

  if (!venue) {
    return null;
  }

  const events = await findUpcomingEventsByVenueId(id);

  return {
    id: venue.id,
    name: venue.name,
    address: venue.address,
    city: venue.city,
    capacity: venue.capacity,
    upcomingEvents: events.map((event) => ({
      id: event.id,
      title: event.title,
      startsAt: event.starts_at,
    })),
  };
}
