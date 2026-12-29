export interface VenueDetails {
  id: string;
  name: string;
  address: string;
  city: string;
  capacity: number;
  upcomingEvents: {
    id: string;
    title: string;
    startsAt: Date;
  }[];
}
