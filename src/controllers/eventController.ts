import type { RequestHandler } from "express";
import { getUpcomingEvents } from "../services/eventService.js";
import type { EventQuery } from "../schemas/eventSchema.js";

export const listEvents: RequestHandler = async (_req, res) => {
  const query = res.locals.query as EventQuery;

  const events = await getUpcomingEvents(query);

  res.status(200).json({
    success: true,
    message:
      events.length === 0
        ? "No upcoming events found"
        : "Upcoming events retrieved successfully",
    data: events,
  });
};
