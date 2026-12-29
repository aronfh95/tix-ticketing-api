import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../app.js";
import db from "../../db/connection.js";
import { randomUUID } from "node:crypto";

let testVenueId: string;
let testCategoryId: string;
let testEventId: string;
let secondTestEventId: string;
let pastTestEventId: string;
let testTicketId: string;
let secondTestTicketId: string;
let testUserId: string;
let testBookingId: string;
let secondTestCategoryId: string;
let secondTestVenueId: string;
let noTicketsEventId: string;

beforeAll(async () => {
  const venue = await db.one<{ id: string }>(
    `INSERT INTO venues (name, address, city, capacity)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    ["Test Venue", "Test Street 1", "Reykjavík", 500],
  );

  testVenueId = venue.id;

  const secondVenue = await db.one<{ id: string }>(
    `INSERT INTO venues (name, address, city, capacity)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    ["Test Venue Akureyri", "Test Street 2", "Akureyri", 300],
  );

  secondTestVenueId = secondVenue.id;

  const category = await db.one<{ id: string }>(
    `INSERT INTO categories (name)
     VALUES ($1)
     RETURNING id`,
    ["Test Category"],
  );

  testCategoryId = category.id;

  const secondCategory = await db.one<{ id: string }>(
    `INSERT INTO categories (name)
     VALUES ($1)
     RETURNING id`,
    ["Test Jazz Category"],
  );

  secondTestCategoryId = secondCategory.id;

  const event = await db.one<{ id: string }>(
    `INSERT INTO events (
      title,
      description,
      starts_at,
      venue_id,
      category_id
    )
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id`,
    [
      "Test Rock Festival",
      "A rock music festival for automated testing",
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      testVenueId,
      testCategoryId,
    ],
  );

  testEventId = event.id;

  const secondEvent = await db.one<{ id: string }>(
    `INSERT INTO events (
      title,
      description,
      starts_at,
      venue_id,
      category_id
    )
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id`,
    [
      "Test Jazz Night",
      "A jazz concert for automated testing",
      new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      secondTestVenueId,
      secondTestCategoryId,
    ],
  );

  secondTestEventId = secondEvent.id;

  const pastEvent = await db.one<{ id: string }>(
    `INSERT INTO events (
      title,
      description,
      starts_at,
      venue_id,
      category_id
    )
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id`,
    [
      "Test Past Event",
      "An event that has already happened",
      new Date(Date.now() - 24 * 60 * 60 * 1000),
      testVenueId,
      testCategoryId,
    ],
  );

  pastTestEventId = pastEvent.id;

  const noTicketsEvent = await db.one<{ id: string }>(
    `INSERT INTO events (
      title,
      description,
      starts_at,
      venue_id,
      category_id
    )
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id`,
    [
      "Test Event Without Tickets",
      "An event without any tickets",
      new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      testVenueId,
      testCategoryId,
    ],
  );

  noTicketsEventId = noTicketsEvent.id;

  const firstTicket = await db.one<{ id: string }>(
    `INSERT INTO tickets (event_id, name, price, quantity)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [testEventId, "General Admission", 5000, 100],
  );

  testTicketId = firstTicket.id;

  const secondTicket = await db.one<{ id: string }>(
    `INSERT INTO tickets (event_id, name, price, quantity)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [secondTestEventId, "General Admission", 8000, 50],
  );

  secondTestTicketId = secondTicket.id;

  const user = await db.one<{ id: string }>(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [
      "Test Event User",
      `event-test-${randomUUID()}@example.com`,
      "test-password-hash",
    ],
  );

  testUserId = user.id;

  const booking = await db.one<{ id: string }>(
    `INSERT INTO bookings (user_id, total_price, status)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [testUserId, 15000, "confirmed"],
  );

  testBookingId = booking.id;

  await db.none(
    `INSERT INTO booking_items (
      booking_id,
      ticket_id,
      quantity,
      unit_price
    )
    VALUES ($1, $2, $3, $4)`,
    [testBookingId, testTicketId, 3, 5000],
  );
});

afterAll(async () => {
  if (testBookingId) {
    await db.none("DELETE FROM bookings WHERE id = $1", [testBookingId]);
  }

  if (testUserId) {
    await db.none("DELETE FROM users WHERE id = $1", [testUserId]);
  }

  if (testTicketId) {
    await db.none("DELETE FROM tickets WHERE id = $1", [testTicketId]);
  }

  if (secondTestTicketId) {
    await db.none("DELETE FROM tickets WHERE id = $1", [secondTestTicketId]);
  }

  if (secondTestEventId) {
    await db.none("DELETE FROM events WHERE id = $1", [secondTestEventId]);
  }

  if (testEventId) {
    await db.none("DELETE FROM events WHERE id = $1", [testEventId]);
  }

  if (pastTestEventId) {
    await db.none("DELETE FROM events WHERE id = $1", [pastTestEventId]);
  }

  if (noTicketsEventId) {
    await db.none("DELETE FROM events WHERE id = $1", [noTicketsEventId]);
  }

  if (secondTestVenueId) {
    await db.none("DELETE FROM venues WHERE id = $1", [secondTestVenueId]);
  }

  if (secondTestCategoryId) {
    await db.none("DELETE FROM categories WHERE id = $1", [
      secondTestCategoryId,
    ]);
  }

  if (testVenueId) {
    await db.none("DELETE FROM venues WHERE id = $1", [testVenueId]);
  }

  if (testCategoryId) {
    await db.none("DELETE FROM categories WHERE id = $1", [testCategoryId]);
  }
});

describe("GET /api/events", () => {
  it("returns 400 for an invalid sortBy parameter", async () => {
    const response = await request(app)
      .get("/api/events")
      .query({ sortBy: "invalid" });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns upcoming events from the database", async () => {
    const response = await request(app).get("/api/events");

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    expect(response.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: testEventId,
          title: "Test Rock Festival",
          venue: expect.objectContaining({
            id: testVenueId,
            city: "Reykjavík",
          }),
          category: expect.objectContaining({
            id: testCategoryId,
            name: "Test Category",
          }),
        }),
      ]),
    );
  });

  it("filters upcoming events by city", async () => {
    const response = await request(app)
      .get("/api/events")
      .query({ city: "Reykjavík" });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    expect(response.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: testEventId,
          venue: expect.objectContaining({
            city: "Reykjavík",
          }),
        }),
      ]),
    );

    expect(
      response.body.data.every(
        (event: { venue: { city: string } }) =>
          event.venue.city === "Reykjavík",
      ),
    ).toBe(true);
  });

  it("filters upcoming events by category", async () => {
    const response = await request(app)
      .get("/api/events")
      .query({ category: "Test Category" });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    expect(response.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: testEventId,
          category: expect.objectContaining({
            id: testCategoryId,
            name: "Test Category",
          }),
        }),
      ]),
    );

    expect(
      response.body.data.every(
        (event: { category: { name: string } }) =>
          event.category.name === "Test Category",
      ),
    ).toBe(true);
  });

  it("filters upcoming events by venue", async () => {
    const response = await request(app)
      .get("/api/events")
      .query({ venue: testVenueId });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    expect(response.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: testEventId,
          venue: expect.objectContaining({
            id: testVenueId,
          }),
        }),
      ]),
    );

    expect(
      response.body.data.every(
        (event: { venue: { id: string } }) => event.venue.id === testVenueId,
      ),
    ).toBe(true);
  });

  it("filters upcoming events by startDate", async () => {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() + 10);

    const response = await request(app)
      .get("/api/events")
      .query({ startDate: startDate.toISOString() });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    expect(response.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: testEventId,
        }),
      ]),
    );

    expect(
      response.body.data.every(
        (event: { startsAt: string }) => new Date(event.startsAt) >= startDate,
      ),
    ).toBe(true);
  });

  it("filters upcoming events by endDate", async () => {
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + 40);

    const response = await request(app)
      .get("/api/events")
      .query({ endDate: endDate.toISOString() });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    expect(response.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: testEventId,
        }),
      ]),
    );

    expect(
      response.body.data.every(
        (event: { startsAt: string }) => new Date(event.startsAt) <= endDate,
      ),
    ).toBe(true);
  });

  it("returns 400 when startDate is after endDate", async () => {
    const response = await request(app).get("/api/events").query({
      startDate: "2027-12-31T00:00:00Z",
      endDate: "2027-01-01T00:00:00Z",
    });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("sorts upcoming events by date ascending", async () => {
    const response = await request(app).get("/api/events").query({
      sortBy: "date",
      sortOrder: "asc",
    });

    expect(response.status).toBe(200);

    const eventIds = response.body.data.map(
      (event: { id: string }) => event.id,
    );

    expect(eventIds).toEqual([
      testEventId,
      secondTestEventId,
      noTicketsEventId,
    ]);
  });

  it("sorts upcoming events by date descending", async () => {
    const response = await request(app).get("/api/events").query({
      sortBy: "date",
      sortOrder: "desc",
    });

    expect(response.status).toBe(200);

    const eventIds = response.body.data.map(
      (event: { id: string }) => event.id,
    );

    expect(eventIds).toEqual([
      noTicketsEventId,
      secondTestEventId,
      testEventId,
    ]);
  });

  it("sorts upcoming events by price ascending", async () => {
    const response = await request(app).get("/api/events").query({
      sortBy: "price",
      sortOrder: "asc",
    });

    expect(response.status).toBe(200);

    const eventIds = response.body.data.map(
      (event: { id: string }) => event.id,
    );

    expect(eventIds).toEqual([
      testEventId,
      secondTestEventId,
      noTicketsEventId,
    ]);
  });

  it("sorts upcoming events by price descending", async () => {
    const response = await request(app).get("/api/events").query({
      sortBy: "price",
      sortOrder: "desc",
    });

    expect(response.status).toBe(200);

    const eventIds = response.body.data.map(
      (event: { id: string }) => event.id,
    );

    expect(eventIds).toEqual([
      secondTestEventId,
      testEventId,
      noTicketsEventId,
    ]);
  });

  it("sorts upcoming events by popularity descending", async () => {
    const response = await request(app).get("/api/events").query({
      sortBy: "popularity",
      sortOrder: "desc",
    });

    expect(response.status).toBe(200);

    const eventIds = response.body.data.map(
      (event: { id: string }) => event.id,
    );

    expect(eventIds).toEqual([
      testEventId,
      ...[secondTestEventId, noTicketsEventId].sort(),
    ]);
  });

  it("sorts upcoming events by popularity ascending", async () => {
    const response = await request(app).get("/api/events").query({
      sortBy: "popularity",
      sortOrder: "asc",
    });

    expect(response.status).toBe(200);

    const eventIds = response.body.data.map(
      (event: { id: string }) => event.id,
    );

    expect(eventIds).toEqual([
      ...[secondTestEventId, noTicketsEventId].sort(),
      testEventId,
    ]);
  });

  it("returns an empty list when no events match the filters", async () => {
    const response = await request(app).get("/api/events").query({
      city: "NonexistentCity",
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "No upcoming events found",
      data: [],
    });
  });

  it("returns 400 for an invalid venue ID", async () => {
    const response = await request(app).get("/api/events").query({
      venue: "invalid-uuid",
    });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 for an invalid startDate", async () => {
    const response = await request(app).get("/api/events").query({
      startDate: "tomorrow",
    });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 for an invalid sortOrder parameter", async () => {
    const response = await request(app).get("/api/events").query({
      sortOrder: "random",
    });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("excludes events after the endDate filter", async () => {
    const endDate = new Date(
      Date.now() + 40 * 24 * 60 * 60 * 1000,
    ).toISOString();

    const response = await request(app).get("/api/events").query({
      endDate,
    });

    expect(response.status).toBe(200);

    const eventIds = response.body.data.map(
      (event: { id: string }) => event.id,
    );

    expect(eventIds).toEqual([testEventId]);
  });

  it("excludes events before the startDate filter", async () => {
    const startDate = new Date(
      Date.now() + 40 * 24 * 60 * 60 * 1000,
    ).toISOString();

    const response = await request(app).get("/api/events").query({
      startDate,
    });

    expect(response.status).toBe(200);

    const eventIds = response.body.data.map(
      (event: { id: string }) => event.id,
    );

    expect(eventIds).toEqual([secondTestEventId, noTicketsEventId]);
  });

  it("excludes events from other categories", async () => {
    const response = await request(app).get("/api/events").query({
      category: "Test Category",
    });

    expect(response.status).toBe(200);

    const eventIds = response.body.data.map(
      (event: { id: string }) => event.id,
    );

    expect(eventIds).toEqual([testEventId, noTicketsEventId]);
  });

  it("excludes events from other cities", async () => {
    const response = await request(app).get("/api/events").query({
      city: "Reykjavík",
    });

    expect(response.status).toBe(200);

    const eventIds = response.body.data.map(
      (event: { id: string }) => event.id,
    );

    expect(eventIds).toEqual([testEventId, noTicketsEventId]);
  });

  it("excludes events from other venues", async () => {
    const response = await request(app).get("/api/events").query({
      venue: testVenueId,
    });

    expect(response.status).toBe(200);

    const eventIds = response.body.data.map(
      (event: { id: string }) => event.id,
    );

    expect(eventIds).toEqual([testEventId, noTicketsEventId]);
  });

  it("filters events by multiple parameters", async () => {
    const response = await request(app).get("/api/events").query({
      city: "Reykjavík",
      category: "Test Category",
      venue: testVenueId,
    });

    expect(response.status).toBe(200);

    const eventIds = response.body.data.map(
      (event: { id: string }) => event.id,
    );

    expect(eventIds).toEqual([testEventId, noTicketsEventId]);
  });

  it("returns 400 for unknown query parameters", async () => {
    const response = await request(app).get("/api/events").query({
      unknownFilter: "test",
    });

    expect(response.status).toBe(400);
  });

  it("excludes past events", async () => {
    const response = await request(app).get("/api/events");

    expect(response.status).toBe(200);

    const eventIds = response.body.data.map(
      (event: { id: string }) => event.id,
    );

    expect(eventIds).not.toContain(pastTestEventId);
  });

  it("returns events without tickets", async () => {
    const response = await request(app).get("/api/events");

    expect(response.status).toBe(200);

    const event = response.body.data.find(
      (event: { id: string }) => event.id === noTicketsEventId,
    );

    expect(event).toBeDefined();
    expect(event.minPrice).toBeNull();
    expect(Number(event.availableTickets)).toBe(0);
    expect(Number(event.popularity)).toBe(0);
  });
  it("calculates available tickets after confirmed bookings", async () => {
    const response = await request(app).get("/api/events");

    expect(response.status).toBe(200);

    const event = response.body.data.find(
      (event: { id: string }) => event.id === testEventId,
    );

    expect(event).toBeDefined();
    expect(Number(event.availableTickets)).toBe(97);
    expect(Number(event.popularity)).toBe(3);
  });
});
