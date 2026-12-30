import type { RequestHandler } from "express";

import { purchaseTickets } from "../services/bookingService.js";

import type { AuthenticatedUser } from "../types/authTypes.js";
import type { PurchaseTicketsInput } from "../types/bookingTypes.js";

export const createBooking: RequestHandler = async (_req, res) => {
  const user = res.locals.user as AuthenticatedUser;
  const input = res.locals.body as PurchaseTicketsInput;

  const booking = await purchaseTickets(user.id, input);

  res.status(201).json({
    success: true,
    message: "Booking created successfully",
    data: booking,
  });
};
