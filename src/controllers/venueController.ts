import type { RequestHandler } from "express";
import { getVenueById } from "../services/venueService.js";
import type { VenueIdParams } from "../schemas/venueSchema.js";

export const getVenueDetails: RequestHandler = async (_req, res) => {
  const { id } = res.locals.params as VenueIdParams;

  const venue = await getVenueById(id);

  if (!venue) {
    res.status(404).json({
      success: false,
      message: "Venue not found",
    });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Venue retrieved successfully",
    data: venue,
  });
};
