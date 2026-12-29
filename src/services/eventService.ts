import { findUpcomingEvents } from "../models/eventModel.js";
import type { EventListItem } from "../types/eventTypes.js";
import type { EventQuery } from "../schemas/eventSchema.js";

export async function getUpcomingEvents(
  query: EventQuery,
): Promise<EventListItem[]> {
  const events = await findUpcomingEvents(query);

  return events.map((event) => ({
    id: event.id,
    title: event.title,
    description: event.description,
    startsAt: event.starts_at,

    venue: {
      id: event.venue_id,
      name: event.venue_name,
      city: event.city,
    },

    category: {
      id: event.category_id,
      name: event.category_name,
    },

    minPrice: event.min_price === null ? null : Number(event.min_price),
    availableTickets: Number(event.available_tickets),
    popularity: Number(event.popularity),
  }));
}
