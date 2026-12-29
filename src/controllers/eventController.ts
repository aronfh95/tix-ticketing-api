import type { RequestHandler } from "express";
import { getEventById, getUpcomingEvents } from "../services/eventService.js";
import type { EventIdParams, EventQuery } from "../schemas/eventSchema.js";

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

export const getEventDetails: RequestHandler = async (_req, res) => {
  const { id } = res.locals.params as EventIdParams;

  const event = await getEventById(id);

  if (!event) {
    res.status(404).json({
      success: false,
      message: "Event not found",
    });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Event retrieved successfully",
    data: event,
  });
};
