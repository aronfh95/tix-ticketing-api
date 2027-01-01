import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import request from "supertest";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";

import app from "../../app.js";
import db from "../../db/connection.js";

interface TestUser {
  id: string;
  accessToken: string;
}

interface TestBooking {
  id: string;
  eventId: string;
  generalTicketId: string;
  vipTicketId: string;
  startsAt: Date;
}

let testUser: TestUser;
let otherUser: TestUser;

let venueId: string;
let categoryId: string;

let futureBooking: TestBooking;
let nearBooking: TestBooking;
let boundaryBooking: TestBooking;
let pastBooking: TestBooking;

const password = "TestPassword123!";

const emails = [
  `cancel-${randomUUID()}@example.com`,
  `cancel-${randomUUID()}@example.com`,
];

async function createTestUser(email: string): Promise<TestUser> {
  const registration = await request(app).post("/api/auth/register").send({
    name: "Cancellation Test User",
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

  const fixtures = await db.tx(async (transaction) => {
    const venue = await transaction.one<{ id: string }>(
      `INSERT INTO venues (name, address, city, capacity)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      ["Cancellation Test Venue", "Test Street 1", "Reykjavík", 500],
    );

    const category = await transaction.one<{ id: string }>(
      `INSERT INTO categories (name)
       VALUES ($1)
       RETURNING id`,
      [`Cancellation Test Category ${randomUUID()}`],
    );

    async function createTestBooking(
      title: string,
      startsAt: Date,
    ): Promise<TestBooking> {
      const event = await transaction.one<{
        id: string;
        starts_at: Date;
      }>(
        `INSERT INTO events (
          title,
          description,
          starts_at,
          venue_id,
          category_id
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, starts_at`,
        [
          title,
          "Event for cancellation testing",
          startsAt,
          venue.id,
          category.id,
        ],
      );

      const generalTicket = await transaction.one<{
        id: string;
      }>(
        `INSERT INTO tickets (event_id, name, price, quantity)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [event.id, "General Admission", 5000, 10],
      );

      const vipTicket = await transaction.one<{
        id: string;
      }>(
        `INSERT INTO tickets (event_id, name, price, quantity)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [event.id, "VIP", 12000, 5],
      );

      const booking = await transaction.one<{ id: string }>(
        `INSERT INTO bookings (
          user_id,
          total_price,
          status
        )
        VALUES ($1, $2, 'confirmed')
        RETURNING id`,
        [testUser.id, 22000],
      );

      await transaction.none(
        `INSERT INTO booking_items (
          booking_id,
          ticket_id,
          quantity,
          unit_price
        )
        VALUES
          ($1, $2, 2, 5000),
          ($1, $3, 1, 12000)`,
        [booking.id, generalTicket.id, vipTicket.id],
      );

      return {
        id: booking.id,
        eventId: event.id,
        generalTicketId: generalTicket.id,
        vipTicketId: vipTicket.id,
        startsAt: event.starts_at,
      };
    }

    const hour = 60 * 60 * 1000;
    const now = Date.now();

    return {
      venueId: venue.id,
      categoryId: category.id,

      futureBooking: await createTestBooking(
        "Future Test Event",
        new Date(now + 48 * hour),
      ),

      nearBooking: await createTestBooking(
        "Near Test Event",
        new Date(now + 12 * hour),
      ),

      boundaryBooking: await createTestBooking(
        "Boundary Test Event",
        new Date(now + 24 * hour),
      ),

      pastBooking: await createTestBooking(
        "Past Test Event",
        new Date(now - 24 * hour),
      ),
    };
  });

  venueId = fixtures.venueId;
  categoryId = fixtures.categoryId;

  futureBooking = fixtures.futureBooking;
  nearBooking = fixtures.nearBooking;
  boundaryBooking = fixtures.boundaryBooking;
  pastBooking = fixtures.pastBooking;
});

beforeEach(async () => {
  await db.none(
    `UPDATE bookings

     SET
       status = 'confirmed',
       cancelled_at = NULL

     WHERE user_id = $1`,
    [testUser.id],
  );
});

afterAll(async () => {
  await db.none(
    `DELETE FROM bookings

     WHERE user_id IN (
       SELECT id FROM users
       WHERE email IN ($1, $2)
     )`,
    emails,
  );

  await db.none("DELETE FROM users WHERE email IN ($1, $2)", emails);

  if (venueId) {
    await db.none(
      `DELETE FROM tickets

       WHERE event_id IN (
         SELECT id FROM events
         WHERE venue_id = $1
       )`,
      [venueId],
    );

    await db.none("DELETE FROM events WHERE venue_id = $1", [venueId]);

    await db.none("DELETE FROM venues WHERE id = $1", [venueId]);
  }

  if (categoryId) {
    await db.none("DELETE FROM categories WHERE id = $1", [categoryId]);
  }
});

function cancel(bookingId: string, token = testUser.accessToken) {
  return request(app)
    .delete(`/api/bookings/${bookingId}`)
    .set("Authorization", `Bearer ${token}`);
}

async function getBookingState(bookingId: string) {
  return db.one<{
    status: string;
    cancelled_at: Date | null;
  }>(
    `SELECT status, cancelled_at
     FROM bookings
     WHERE id = $1`,
    [bookingId],
  );
}

describe("DELETE /api/bookings/:id", () => {
  it("should cancel a booking and simulate a full refund", async () => {
    const response = await cancel(futureBooking.id);

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      success: true,
      message: "Booking cancelled successfully",
      data: {
        id: futureBooking.id,
        status: "cancelled",
        cancelledAt: expect.any(String),
        refund: {
          amount: 22000,
          status: "simulated",
        },
      },
    });

    const booking = await getBookingState(futureBooking.id);

    expect(booking.status).toBe("cancelled");
    expect(booking.cancelled_at).toBeInstanceOf(Date);

    const savedItems = await db.one<{ count: number }>(
      `SELECT COUNT(*)::int AS count
       FROM booking_items
       WHERE booking_id = $1`,
      [futureBooking.id],
    );

    expect(savedItems.count).toBe(2);

    const history = await request(app)
      .get("/api/bookings")
      .set("Authorization", `Bearer ${testUser.accessToken}`);

    expect(history.status).toBe(200);

    expect(history.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: futureBooking.id,
          status: "cancelled",
          totalPrice: 22000,
        }),
      ]),
    );
  });

  it("should restore availability for all cancelled ticket types", async () => {
    const before = await request(app).get(
      `/api/events/${futureBooking.eventId}`,
    );

    expect(before.status).toBe(200);

    expect(before.body.data.tickets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: futureBooking.generalTicketId,
          availableTickets: 8,
        }),
        expect.objectContaining({
          id: futureBooking.vipTicketId,
          availableTickets: 4,
        }),
      ]),
    );

    const response = await cancel(futureBooking.id);

    expect(response.status).toBe(200);

    const after = await request(app).get(
      `/api/events/${futureBooking.eventId}`,
    );

    expect(after.status).toBe(200);

    expect(after.body.data.tickets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: futureBooking.generalTicketId,
          availableTickets: 10,
        }),
        expect.objectContaining({
          id: futureBooking.vipTicketId,
          availableTickets: 5,
        }),
      ]),
    );
  });

  it("should return 401 without an access token", async () => {
    const response = await request(app).delete(
      `/api/bookings/${futureBooking.id}`,
    );

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("should return 401 with an invalid access token", async () => {
    const response = await cancel(futureBooking.id, "invalid.jwt.token");

    expect(response.status).toBe(401);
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
      const response = await cancel(futureBooking.id);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe("UNAUTHORIZED");
    } finally {
      clock.mockRestore();
    }
  });

  it("should return 400 for an invalid booking UUID", async () => {
    const response = await cancel("invalid-uuid");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("should return 404 when the booking does not exist", async () => {
    const response = await cancel(randomUUID());

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("should return 403 when cancelling another user's booking", async () => {
    const response = await cancel(futureBooking.id, otherUser.accessToken);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");

    const booking = await getBookingState(futureBooking.id);

    expect(booking.status).toBe("confirmed");
    expect(booking.cancelled_at).toBeNull();
  });

  it("should reject cancellation within 24 hours of the event", async () => {
    const response = await cancel(nearBooking.id);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CONFLICT");

    const booking = await getBookingState(nearBooking.id);

    expect(booking.status).toBe("confirmed");
    expect(booking.cancelled_at).toBeNull();

    const eventResponse = await request(app).get(
      `/api/events/${nearBooking.eventId}`,
    );

    expect(eventResponse.status).toBe(200);

    expect(eventResponse.body.data.tickets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: nearBooking.generalTicketId,
          availableTickets: 8,
        }),
        expect.objectContaining({
          id: nearBooking.vipTicketId,
          availableTickets: 4,
        }),
      ]),
    );
  });

  it("should reject cancellation exactly 24 hours before the event", async () => {
    const clock = vi
      .spyOn(Date, "now")
      .mockReturnValue(
        boundaryBooking.startsAt.getTime() - 24 * 60 * 60 * 1000,
      );

    try {
      const response = await cancel(boundaryBooking.id);

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe("CONFLICT");

      const booking = await getBookingState(boundaryBooking.id);

      expect(booking.status).toBe("confirmed");
      expect(booking.cancelled_at).toBeNull();
    } finally {
      clock.mockRestore();
    }
  });

  it("should reject cancellation for a past event", async () => {
    const response = await cancel(pastBooking.id);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CONFLICT");

    const booking = await getBookingState(pastBooking.id);

    expect(booking.status).toBe("confirmed");
    expect(booking.cancelled_at).toBeNull();
  });

  it("should prevent a booking from being cancelled twice", async () => {
    const firstResponse = await cancel(futureBooking.id);

    expect(firstResponse.status).toBe(200);

    const secondResponse = await cancel(futureBooking.id);

    expect(secondResponse.status).toBe(409);
    expect(secondResponse.body.error.code).toBe("CONFLICT");

    expect(secondResponse.body.error.message).toBe(
      "Booking is already cancelled",
    );

    const booking = await getBookingState(futureBooking.id);

    expect(booking.status).toBe("cancelled");

    expect(booking.cancelled_at?.toISOString()).toBe(
      firstResponse.body.data.cancelledAt,
    );
  });

  it("should prevent duplicate refunds during concurrent cancellations", async () => {
    const responses = await Promise.all([
      cancel(futureBooking.id),
      cancel(futureBooking.id),
    ]);

    const statuses = responses
      .map((response) => response.status)
      .sort((a, b) => a - b);

    expect(statuses).toEqual([200, 409]);

    const successfulResponses = responses.filter(
      (response) => response.status === 200,
    );

    expect(successfulResponses).toHaveLength(1);

    expect(successfulResponses[0].body.data.refund).toEqual({
      amount: 22000,
      status: "simulated",
    });

    const booking = await getBookingState(futureBooking.id);

    expect(booking.status).toBe("cancelled");
    expect(booking.cancelled_at).toBeInstanceOf(Date);
  });
});
