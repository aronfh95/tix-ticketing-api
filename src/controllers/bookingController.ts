import type { RequestHandler } from "express";

import {
  cancelBooking,
  getBookingHistory,
  purchaseTickets,
} from "../services/bookingService.js";

import type { AuthenticatedUser } from "../types/authTypes.js";
import type { PurchaseTicketsInput } from "../types/bookingTypes.js";
import type { BookingIdParams } from "../schemas/bookingSchema.js";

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

export const listBookings: RequestHandler = async (_req, res) => {
  const user = res.locals.user as AuthenticatedUser;

  const bookings = await getBookingHistory(user.id);

  res.status(200).json({
    success: true,
    message:
      bookings.length === 0
        ? "No bookings found"
        : "Booking history retrieved successfully",
    data: bookings,
  });
};

export const cancelUserBooking: RequestHandler = async (_req, res) => {
  const user = res.locals.user as AuthenticatedUser;
  const { id } = res.locals.params as BookingIdParams;

  const booking = await cancelBooking(user.id, id);

  res.status(200).json({
    success: true,
    message: "Booking cancelled successfully",
    data: booking,
  });
};
