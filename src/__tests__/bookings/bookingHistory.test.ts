import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import request from "supertest";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";

import app from "../../app.js";
import db from "../../db/connection.js";

interface TestUser {
  id: string;
  accessToken: string;
}

let testUser: TestUser;
let otherUser: TestUser;
let emptyUser: TestUser;

let venueId: string;
let categoryId: string;
let eventId: string;

let generalTicketId: string;
let vipTicketId: string;

let confirmedBookingId: string;
let cancelledBookingId: string;
let otherBookingId: string;

const password = "TestPassword123!";

const emails = [
  `history-${randomUUID()}@example.com`,
  `history-${randomUUID()}@example.com`,
  `history-${randomUUID()}@example.com`,
];

async function createTestUser(email: string): Promise<TestUser> {
  const registration = await request(app).post("/api/auth/register").send({
    name: "Booking History Test User",
    email,
    password,
  });

  expect(registration.status).toBe(201);

  const login = await request(app)
    .post("/api/auth/login")
    .send({ email, password });

  expect(login.status).toBe(200);

  return {
    id: registration.body.data.id,
    accessToken: login.body.data.accessToken,
  };
}

beforeAll(async () => {
  testUser = await createTestUser(emails[0]);
  otherUser = await createTestUser(emails[1]);
  emptyUser = await createTestUser(emails[2]);

  const fixtures = await db.tx(async (transaction) => {
    const venue = await transaction.one<{ id: string }>(
      `INSERT INTO venues (name, address, city, capacity)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      ["History Test Venue", "Test Street 1", "Reykjavík", 500],
    );

    const category = await transaction.one<{ id: string }>(
      `INSERT INTO categories (name)
       VALUES ($1)
       RETURNING id`,
      [`History Test Category ${randomUUID()}`],
    );

    const event = await transaction.one<{ id: string }>(
      `INSERT INTO events (
        title,
        description,
        starts_at,
        venue_id,
        category_id
      )
      VALUES ($1, $2, NOW() + INTERVAL '30 days', $3, $4)
      RETURNING id`,
      [
        "History Test Concert",
        "A concert for booking history tests",
        venue.id,
        category.id,
      ],
    );

    const generalTicket = await transaction.one<{ id: string }>(
      `INSERT INTO tickets (event_id, name, price, quantity)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [event.id, "General Admission", 6500, 100],
    );

    const vipTicket = await transaction.one<{ id: string }>(
      `INSERT INTO tickets (event_id, name, price, quantity)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [event.id, "VIP", 15000, 50],
    );

    const confirmedBooking = await transaction.one<{
      id: string;
    }>(
      `INSERT INTO bookings (
        user_id,
        total_price,
        status,
        created_at
      )
      VALUES ($1, $2, 'confirmed', NOW())
      RETURNING id`,
      [testUser.id, 17000],
    );

    await transaction.none(
      `INSERT INTO booking_items (
        booking_id,
        ticket_id,
        quantity,
        unit_price
      )
      VALUES
        ($1, $2, 1, 5000),
        ($1, $3, 1, 12000)`,
      [confirmedBooking.id, generalTicket.id, vipTicket.id],
    );

    const cancelledBooking = await transaction.one<{
      id: string;
    }>(
      `INSERT INTO bookings (
        user_id,
        total_price,
        status,
        created_at,
        cancelled_at
      )
      VALUES (
        $1,
        $2,
        'cancelled',
        NOW() - INTERVAL '2 days',
        NOW() - INTERVAL '1 day'
      )
      RETURNING id`,
      [testUser.id, 9000],
    );

    await transaction.none(
      `INSERT INTO booking_items (
        booking_id,
        ticket_id,
        quantity,
        unit_price
      )
      VALUES ($1, $2, 2, 4500)`,
      [cancelledBooking.id, generalTicket.id],
    );

    const otherBooking = await transaction.one<{
      id: string;
    }>(
      `INSERT INTO bookings (
        user_id,
        total_price,
        status
      )
      VALUES ($1, $2, 'confirmed')
      RETURNING id`,
      [otherUser.id, 6500],
    );

    await transaction.none(
      `INSERT INTO booking_items (
        booking_id,
        ticket_id,
        quantity,
        unit_price
      )
      VALUES ($1, $2, 1, 6500)`,
      [otherBooking.id, generalTicket.id],
    );

    return {
      venueId: venue.id,
      categoryId: category.id,
      eventId: event.id,
      generalTicketId: generalTicket.id,
      vipTicketId: vipTicket.id,
      confirmedBookingId: confirmedBooking.id,
      cancelledBookingId: cancelledBooking.id,
      otherBookingId: otherBooking.id,
    };
  });

  venueId = fixtures.venueId;
  categoryId = fixtures.categoryId;
  eventId = fixtures.eventId;

  generalTicketId = fixtures.generalTicketId;
  vipTicketId = fixtures.vipTicketId;

  confirmedBookingId = fixtures.confirmedBookingId;
  cancelledBookingId = fixtures.cancelledBookingId;
  otherBookingId = fixtures.otherBookingId;
});

afterAll(async () => {
  await db.none(
    `DELETE FROM bookings
     WHERE user_id IN (
       SELECT id FROM users
       WHERE email IN ($1, $2, $3)
     )`,
    emails,
  );

  await db.none(
    `DELETE FROM users
     WHERE email IN ($1, $2, $3)`,
    emails,
  );

  if (eventId) {
    await db.none("DELETE FROM tickets WHERE event_id = $1", [eventId]);

    await db.none("DELETE FROM events WHERE id = $1", [eventId]);
  }

  if (venueId) {
    await db.none("DELETE FROM venues WHERE id = $1", [venueId]);
  }

  if (categoryId) {
    await db.none("DELETE FROM categories WHERE id = $1", [categoryId]);
  }
});

describe("GET /api/bookings", () => {
  it("should return booking history with event details and multiple ticket types", async () => {
    const response = await request(app)
      .get("/api/bookings")
      .set("Authorization", `Bearer ${testUser.accessToken}`);

    expect(response.status).toBe(200);

    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe(
      "Booking history retrieved successfully",
    );

    expect(response.body.data).toHaveLength(2);

    const booking = response.body.data.find(
      (booking: { id: string }) => booking.id === confirmedBookingId,
    );

    expect(booking).toMatchObject({
      id: confirmedBookingId,
      userId: testUser.id,
      status: "confirmed",
      totalPrice: 17000,
      createdAt: expect.any(String),
      cancelledAt: null,

      event: {
        id: eventId,
        title: "History Test Concert",
        description: "A concert for booking history tests",
        startsAt: expect.any(String),

        venue: {
          id: venueId,
          name: "History Test Venue",
          city: "Reykjavík",
        },
      },
    });

    expect(booking.items).toHaveLength(2);

    expect(booking.items).toEqual(
      expect.arrayContaining([
        {
          ticketId: generalTicketId,
          ticketName: "General Admission",
          quantity: 1,
          unitPrice: 5000,
          totalPrice: 5000,
        },
        {
          ticketId: vipTicketId,
          ticketName: "VIP",
          quantity: 1,
          unitPrice: 12000,
          totalPrice: 12000,
        },
      ]),
    );
  });

  it("should include cancelled bookings and sort newest bookings first", async () => {
    const response = await request(app)
      .get("/api/bookings")
      .set("Authorization", `Bearer ${testUser.accessToken}`);

    expect(response.status).toBe(200);

    const bookingIds = response.body.data.map(
      (booking: { id: string }) => booking.id,
    );

    expect(bookingIds).toEqual([confirmedBookingId, cancelledBookingId]);

    expect(response.body.data[1]).toMatchObject({
      id: cancelledBookingId,
      status: "cancelled",
      cancelledAt: expect.any(String),
      totalPrice: 9000,

      items: [
        {
          ticketId: generalTicketId,
          ticketName: "General Admission",
          quantity: 2,
          unitPrice: 4500,
          totalPrice: 9000,
        },
      ],
    });
  });

  it("should only return bookings belonging to the authenticated user", async () => {
    const response = await request(app)
      .get("/api/bookings")
      .set("Authorization", `Bearer ${testUser.accessToken}`);

    expect(response.status).toBe(200);

    const bookingIds = response.body.data.map(
      (booking: { id: string }) => booking.id,
    );

    expect(bookingIds).toEqual([confirmedBookingId, cancelledBookingId]);

    expect(bookingIds).not.toContain(otherBookingId);

    const otherResponse = await request(app)
      .get("/api/bookings")
      .set("Authorization", `Bearer ${otherUser.accessToken}`);

    expect(otherResponse.status).toBe(200);
    expect(otherResponse.body.data).toHaveLength(1);

    expect(otherResponse.body.data[0]).toMatchObject({
      id: otherBookingId,
      userId: otherUser.id,
    });
  });

  it("should return an empty list when the user has no bookings", async () => {
    const response = await request(app)
      .get("/api/bookings")
      .set("Authorization", `Bearer ${emptyUser.accessToken}`);

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      success: true,
      message: "No bookings found",
      data: [],
    });
  });

  it("should return 401 without an access token", async () => {
    const response = await request(app).get("/api/bookings");

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("should return 401 with an invalid access token", async () => {
    const response = await request(app)
      .get("/api/bookings")
      .set("Authorization", "Bearer invalid.jwt.token");

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("should return 401 with an expired access token", async () => {
    const payload = jwt.decode(testUser.accessToken);

    if (
      !payload ||
      typeof payload === "string" ||
      typeof payload.exp !== "number"
    ) {
      throw new Error("Access token has no expiration date");
    }

    const clock = vi
      .spyOn(Date, "now")
      .mockReturnValue((payload.exp + 1) * 1000);

    try {
      const response = await request(app)
        .get("/api/bookings")
        .set("Authorization", `Bearer ${testUser.accessToken}`);

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe("UNAUTHORIZED");
      expect(response.body.error.message).toBe("Invalid or expired token");
    } finally {
      clock.mockRestore();
    }
  });
});
