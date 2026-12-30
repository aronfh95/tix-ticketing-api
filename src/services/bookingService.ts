import db from "../db/connection.js";

import {
  findTicketForPurchase,
  createBooking,
  createBookingItem,
} from "../models/bookingModel.js";

import { NotFoundError } from "../errors/NotFoundError.js";
import { ConflictError } from "../errors/ConflictError.js";
import { PaymentError } from "../errors/PaymentError.js";

import type {
  PurchaseTicketsInput,
  BookingDetails,
  BookingItemDetails,
} from "../types/bookingTypes.js";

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
