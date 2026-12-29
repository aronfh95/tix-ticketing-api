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
