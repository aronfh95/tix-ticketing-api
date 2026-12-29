import {
  findEventById,
  findEventTickets,
  findUpcomingEvents,
} from "../models/eventModel.js";
import type { EventDetails, EventListItem } from "../types/eventTypes.js";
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

export async function getEventById(id: string): Promise<EventDetails | null> {
  const event = await findEventById(id);

  if (!event) {
    return null;
  }

  const tickets = await findEventTickets(id);

  return {
    id: event.id,
    title: event.title,
    description: event.description,
    startsAt: event.starts_at,

    venue: {
      id: event.venue_id,
      name: event.venue_name,
      address: event.venue_address,
      city: event.venue_city,
      capacity: event.venue_capacity,
    },

    category: {
      id: event.category_id,
      name: event.category_name,
    },

    tickets: tickets.map((ticket) => ({
      id: ticket.id,
      name: ticket.name,
      price: Number(ticket.price),
      availableTickets: Number(ticket.available_tickets),
    })),
  };
}
