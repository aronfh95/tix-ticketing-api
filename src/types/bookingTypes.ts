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
