import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../app.js";
import db from "../../db/connection.js";
import { randomUUID } from "node:crypto";

let testVenueId: string;
let testCategoryId: string;
let testEventId: string;
let testTicketId: string;

let testUserId: string;
let confirmedBookingId: string;
let cancelledBookingId: string;

let noTicketsEventId: string;
let pastEventId: string;

// ============================================
// Test setup
// ============================================

beforeAll(async () => {
  const venue = await db.one<{ id: string }>(
    `INSERT INTO venues (name, address, city, capacity)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    ["UC2 Test Venue", "Test Street 10", "Reykjavík", 500],
  );

  testVenueId = venue.id;

  const category = await db.one<{ id: string }>(
    `INSERT INTO categories (name)
     VALUES ($1)
     RETURNING id`,
    ["UC2 Test Category"],
  );

  testCategoryId = category.id;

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
      "UC2 Test Concert",
      "A concert for testing event details",
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      testVenueId,
      testCategoryId,
    ],
  );

  testEventId = event.id;

  const ticket = await db.one<{ id: string }>(
    `INSERT INTO tickets (event_id, name, price, quantity)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [testEventId, "General Admission", 5000, 100],
  );

  testTicketId = ticket.id;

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
      "UC2 Event Without Tickets",
      "An event without tickets",
      new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      testVenueId,
      testCategoryId,
    ],
  );

  noTicketsEventId = noTicketsEvent.id;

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
      "UC2 Past Event",
      "An event that has already happened",
      new Date(Date.now() - 24 * 60 * 60 * 1000),
      testVenueId,
      testCategoryId,
    ],
  );

  pastEventId = pastEvent.id;

  const user = await db.one<{ id: string }>(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [
      "UC2 Test User",
      `uc2-test-${randomUUID()}@example.com`,
      "test-password-hash",
    ],
  );

  testUserId = user.id;

  // Confirmed booking: 20 tickets
  const confirmedBooking = await db.one<{ id: string }>(
    `INSERT INTO bookings (user_id, total_price, status)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [testUserId, 100000, "confirmed"],
  );

  confirmedBookingId = confirmedBooking.id;

  await db.none(
    `INSERT INTO booking_items (
      booking_id,
      ticket_id,
      quantity,
      unit_price
    )
    VALUES ($1, $2, $3, $4)`,
    [confirmedBookingId, testTicketId, 20, 5000],
  );

  // Cancelled booking: 10 tickets
  const cancelledBooking = await db.one<{ id: string }>(
    `INSERT INTO bookings (user_id, total_price, status)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [testUserId, 50000, "cancelled"],
  );

  cancelledBookingId = cancelledBooking.id;

  await db.none(
    `INSERT INTO booking_items (
      booking_id,
      ticket_id,
      quantity,
      unit_price
    )
    VALUES ($1, $2, $3, $4)`,
    [cancelledBookingId, testTicketId, 10, 5000],
  );
});

// ============================================
// Test cleanup
// ============================================

afterAll(async () => {
  if (confirmedBookingId) {
    await db.none("DELETE FROM bookings WHERE id = $1", [confirmedBookingId]);
  }

  if (cancelledBookingId) {
    await db.none("DELETE FROM bookings WHERE id = $1", [cancelledBookingId]);
  }

  if (testUserId) {
    await db.none("DELETE FROM users WHERE id = $1", [testUserId]);
  }

  if (testTicketId) {
    await db.none("DELETE FROM tickets WHERE id = $1", [testTicketId]);
  }

  if (testEventId) {
    await db.none("DELETE FROM events WHERE id = $1", [testEventId]);
  }

  if (noTicketsEventId) {
    await db.none("DELETE FROM events WHERE id = $1", [noTicketsEventId]);
  }

  if (pastEventId) {
    await db.none("DELETE FROM events WHERE id = $1", [pastEventId]);
  }

  if (testVenueId) {
    await db.none("DELETE FROM venues WHERE id = $1", [testVenueId]);
  }

  if (testCategoryId) {
    await db.none("DELETE FROM categories WHERE id = $1", [testCategoryId]);
  }
});

// ============================================
// GET /api/events/:id
// ============================================

describe("GET /api/events/:id", () => {
  it("should return 200 and event details for an existing event", async () => {
    const response = await request(app).get(`/api/events/${testEventId}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("Event retrieved successfully");

    expect(response.body.data).toMatchObject({
      id: testEventId,
      title: "UC2 Test Concert",
      description: "A concert for testing event details",
      venue: {
        id: testVenueId,
        name: "UC2 Test Venue",
        address: "Test Street 10",
        city: "Reykjavík",
        capacity: 500,
      },
      category: {
        id: testCategoryId,
        name: "UC2 Test Category",
      },
      tickets: [
        {
          id: testTicketId,
          name: "General Admission",
          price: 5000,
          availableTickets: 80,
        },
      ],
    });

    expect(Number.isNaN(Date.parse(response.body.data.startsAt))).toBe(false);
  });

  it("should return 404 when event does not exist", async () => {
    const response = await request(app).get(`/api/events/${randomUUID()}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: "Event not found",
    });
  });

  it("should return 400 when event ID is not a valid UUID", async () => {
    const response = await request(app).get("/api/events/invalid-id");

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("should subtract confirmed bookings from available tickets", async () => {
    const response = await request(app).get(`/api/events/${testEventId}`);

    expect(response.status).toBe(200);

    expect(response.body.data.tickets).toEqual([
      {
        id: testTicketId,
        name: "General Admission",
        price: 5000,
        availableTickets: 80,
      },
    ]);
  });

  it("should not subtract cancelled bookings from available tickets", async () => {
    const response = await request(app).get(`/api/events/${testEventId}`);

    expect(response.status).toBe(200);

    // 100 total - 20 confirmed = 80 available.
    // 10 cancelled tickets must not reduce availability.
    expect(response.body.data.tickets[0].availableTickets).toBe(80);
  });

  it("should return an empty tickets array when event has no tickets", async () => {
    const response = await request(app).get(`/api/events/${noTicketsEventId}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.id).toBe(noTicketsEventId);
    expect(response.body.data.tickets).toEqual([]);
  });

  it("should return event details for a past event", async () => {
    const response = await request(app).get(`/api/events/${pastEventId}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    expect(response.body.data).toMatchObject({
      id: pastEventId,
      title: "UC2 Past Event",
      description: "An event that has already happened",
      tickets: [],
    });

    expect(new Date(response.body.data.startsAt).getTime()).toBeLessThan(
      Date.now(),
    );
  });
});
