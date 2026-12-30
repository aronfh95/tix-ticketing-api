export interface PurchaseTicketItem {
  ticketId: string;
  quantity: number;
}

export interface PurchaseTicketsInput {
  eventId: string;
  items: PurchaseTicketItem[];
  paymentToken: "test_success" | "test_declined";
}

export interface BookingItemDetails {
  ticketId: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface BookingDetails {
  id: string;
  userId: string;
  eventId: string;
  items: BookingItemDetails[];
  totalPrice: number;
  status: "confirmed";
  createdAt: Date;
}

export interface BookingHistoryItem extends BookingItemDetails {
  ticketName: string;
}

export interface BookingHistoryEntry {
  id: string;
  userId: string;
  status: "confirmed" | "cancelled";
  totalPrice: number;
  createdAt: Date;
  cancelledAt: Date | null;

  event: {
    id: string;
    title: string;
    description: string | null;
    startsAt: Date;

    venue: {
      id: string;
      name: string;
      city: string;
    };
  };

  items: BookingHistoryItem[];
}

export interface BookingCancellationDetails {
  id: string;
  status: "cancelled";
  cancelledAt: Date;

  refund: {
    amount: number;
    status: "simulated";
  };
}
