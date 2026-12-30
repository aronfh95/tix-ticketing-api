import db from "../db/connection.js";

import {
  findTicketForPurchase,
  createBooking,
  createBookingItem,
  findBookingsByUserId,
  findBookingForCancellation,
  cancelBookingById,
} from "../models/bookingModel.js";

import { NotFoundError } from "../errors/NotFoundError.js";
import { ConflictError } from "../errors/ConflictError.js";
import { PaymentError } from "../errors/PaymentError.js";

import type {
  PurchaseTicketsInput,
  BookingDetails,
  BookingItemDetails,
  BookingHistoryEntry,
  BookingCancellationDetails,
} from "../types/bookingTypes.js";
import { ForbiddenError } from "../errors/ForbiddenError.js";

interface PreparedTicket {
  ticketId: string;
  quantity: number;
  unitPrice: string;
  totalPriceInCents: number;
}

export async function purchaseTickets(
  userId: string,
  input: PurchaseTicketsInput,
): Promise<BookingDetails> {
  return db.tx(async (transaction) => {
    const preparedTickets: PreparedTicket[] = [];

    let totalPriceInCents = 0;

    const sortedItems = [...input.items].sort((a, b) =>
      a.ticketId.localeCompare(b.ticketId),
    );

    for (const item of sortedItems) {
      const ticket = await findTicketForPurchase(transaction, item.ticketId);

      if (!ticket) {
        throw new NotFoundError("Ticket type not found");
      }

      if (ticket.event_id !== input.eventId) {
        throw new NotFoundError("Ticket type not found for this event");
      }

      if (ticket.starts_at.getTime() <= Date.now()) {
        throw new ConflictError(
          "Cannot purchase tickets for an event that has already started",
        );
      }

      const availableTickets = ticket.quantity - Number(ticket.sold_quantity);

      if (item.quantity > availableTickets) {
        throw new ConflictError("Not enough tickets available");
      }

      const unitPriceInCents = Math.round(Number(ticket.price) * 100);

      const itemTotalInCents = unitPriceInCents * item.quantity;

      totalPriceInCents += itemTotalInCents;

      if (totalPriceInCents > 9_999_999_999) {
        throw new ConflictError("Booking total exceeds the allowed limit");
      }

      preparedTickets.push({
        ticketId: ticket.id,
        quantity: item.quantity,
        unitPrice: ticket.price,
        totalPriceInCents: itemTotalInCents,
      });
    }

    if (input.paymentToken !== "test_success") {
      throw new PaymentError("Payment was declined");
    }

    const booking = await createBooking(
      transaction,
      userId,
      totalPriceInCents / 100,
    );

    const bookingItems: BookingItemDetails[] = [];

    for (const ticket of preparedTickets) {
      const bookingItem = await createBookingItem(
        transaction,
        booking.id,
        ticket.ticketId,
        ticket.quantity,
        ticket.unitPrice,
      );

      bookingItems.push({
        ticketId: bookingItem.ticket_id,
        quantity: bookingItem.quantity,
        unitPrice: Number(bookingItem.unit_price),
        totalPrice: ticket.totalPriceInCents / 100,
      });
    }

    return {
      id: booking.id,
      userId: booking.user_id,
      eventId: input.eventId,
      items: bookingItems,
      totalPrice: Number(booking.total_price),
      status: "confirmed",
      createdAt: booking.created_at,
    };
  });
}

export async function getBookingHistory(
  userId: string,
): Promise<BookingHistoryEntry[]> {
  const rows = await findBookingsByUserId(userId);

  const bookings = new Map<string, BookingHistoryEntry>();

  for (const row of rows) {
    let booking = bookings.get(row.booking_id);

    if (!booking) {
      booking = {
        id: row.booking_id,
        userId: row.user_id,
        status: row.status,
        totalPrice: Number(row.total_price),
        createdAt: row.created_at,
        cancelledAt: row.cancelled_at,

        event: {
          id: row.event_id,
          title: row.event_title,
          description: row.event_description,
          startsAt: row.starts_at,

          venue: {
            id: row.venue_id,
            name: row.venue_name,
            city: row.city,
          },
        },

        items: [],
      };

      bookings.set(row.booking_id, booking);
    }

    const unitPriceInCents = Math.round(Number(row.unit_price) * 100);

    booking.items.push({
      ticketId: row.ticket_id,
      ticketName: row.ticket_name,
      quantity: row.quantity,
      unitPrice: Number(row.unit_price),
      totalPrice: (unitPriceInCents * row.quantity) / 100,
    });
  }

  return Array.from(bookings.values());
}

export async function cancelBooking(
  userId: string,
  bookingId: string,
): Promise<BookingCancellationDetails> {
  return db.tx(async (transaction) => {
    const booking = await findBookingForCancellation(transaction, bookingId);

    if (!booking) {
      throw new NotFoundError("Booking not found");
    }

    if (booking.user_id !== userId) {
      throw new ForbiddenError("You are not allowed to cancel this booking");
    }

    if (booking.status === "cancelled") {
      throw new ConflictError("Booking is already cancelled");
    }

    if (!booking.starts_at) {
      throw new ConflictError("Booking has no associated event");
    }

    const cancellationLimit = 24 * 60 * 60 * 1000;

    const timeUntilEvent = booking.starts_at.getTime() - Date.now();

    if (timeUntilEvent <= cancellationLimit) {
      throw new ConflictError(
        "Bookings can only be cancelled more than 24 hours before the event",
      );
    }

    const cancelledBooking = await cancelBookingById(transaction, bookingId);

    return {
      id: cancelledBooking.id,
      status: cancelledBooking.status,
      cancelledAt: cancelledBooking.cancelled_at,

      refund: {
        amount: Number(cancelledBooking.total_price),
        status: "simulated",
      },
    };
  });
}
