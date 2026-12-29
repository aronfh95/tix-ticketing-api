export interface EventListItem {
  id: string;
  title: string;
  description: string | null;
  startsAt: Date;

  venue: {
    id: string;
    name: string;
    city: string;
  };

  category: {
    id: string;
    name: string;
  };

  minPrice: number | null;
  availableTickets: number;
  popularity: number;
}

export interface EventDetails {
  id: string;
  title: string;
  description: string | null;
  startsAt: Date;

  venue: {
    id: string;
    name: string;
    address: string;
    city: string;
    capacity: number;
  };

  category: {
    id: string;
    name: string;
  };

  tickets: {
    id: string;
    name: string;
    price: number;
    availableTickets: number;
  }[];
}
