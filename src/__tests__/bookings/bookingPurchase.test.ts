import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import request from "supertest";
import { randomUUID } from "node:crypto";

import app from "../../app.js";
import db from "../../db/connection.js";

let userId: string;
let accessToken: string;

let venueId: string;
let categoryId: string;

let eventId: string;
let otherEventId: string;
let pastEventId: string;

let generalTicketId: string;
let vipTicketId: string;
let pastTicketId: string;

const email = `booking-test-${randomUUID()}@example.com`;
const password = "TestPassword123!";

beforeAll(async () => {
  const registration = await request(app).post("/api/auth/register").send({
    name: "Booking Test User",
    email,
    password,
  });

  expect(registration.status).toBe(201);

  userId = registration.body.data.id;

  const login = await request(app)
    .post("/api/auth/login")
    .send({ email, password });

  expect(login.status).toBe(200);

  accessToken = login.body.data.accessToken;

  const fixtures = await db.tx(async (transaction) => {
    const venue = await transaction.one<{ id: string }>(
      `INSERT INTO venues (name, address, city, capacity)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      ["Booking Test Venue", "Test Street 1", "Reykjavík", 500],
    );

    const category = await transaction.one<{ id: string }>(
      `INSERT INTO categories (name)
       VALUES ($1)
       RETURNING id`,
      [`Booking Test Category ${randomUUID()}`],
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
        "Booking Test Event",
        "An upcoming event for booking tests",
        venue.id,
        category.id,
      ],
    );

    const otherEvent = await transaction.one<{ id: string }>(
      `INSERT INTO events (
        title,
        starts_at,
        venue_id,
        category_id
      )
      VALUES ($1, NOW() + INTERVAL '60 days', $2, $3)
      RETURNING id`,
      ["Other Test Event", venue.id, category.id],
    );

    const pastEvent = await transaction.one<{ id: string }>(
      `INSERT INTO events (
        title,
        starts_at,
        venue_id,
        category_id
      )
      VALUES ($1, NOW() - INTERVAL '1 day', $2, $3)
      RETURNING id`,
      ["Past Test Event", venue.id, category.id],
    );

    const generalTicket = await transaction.one<{ id: string }>(
      `INSERT INTO tickets (event_id, name, price, quantity)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [event.id, "General Admission", 5000, 10],
    );

    const vipTicket = await transaction.one<{ id: string }>(
      `INSERT INTO tickets (event_id, name, price, quantity)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [event.id, "VIP", 12000, 5],
    );

    const pastTicket = await transaction.one<{ id: string }>(
      `INSERT INTO tickets (event_id, name, price, quantity)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [pastEvent.id, "General Admission", 5000, 10],
    );

    return {
      venueId: venue.id,
      categoryId: category.id,
      eventId: event.id,
      otherEventId: otherEvent.id,
      pastEventId: pastEvent.id,
      generalTicketId: generalTicket.id,
      vipTicketId: vipTicket.id,
      pastTicketId: pastTicket.id,
    };
  });

  venueId = fixtures.venueId;
  categoryId = fixtures.categoryId;
  eventId = fixtures.eventId;
  otherEventId = fixtures.otherEventId;
  pastEventId = fixtures.pastEventId;
  generalTicketId = fixtures.generalTicketId;
  vipTicketId = fixtures.vipTicketId;
  pastTicketId = fixtures.pastTicketId;
});

afterEach(async () => {
  if (userId) {
    await db.none("DELETE FROM bookings WHERE user_id = $1", [userId]);
  }
});

afterAll(async () => {
  if (userId) {
    await db.none("DELETE FROM bookings WHERE user_id = $1", [userId]);

    await db.none("DELETE FROM users WHERE id = $1", [userId]);
  }

  if (eventId) {
    await db.none(
      `DELETE FROM tickets
       WHERE event_id IN ($1, $2, $3)`,
      [eventId, otherEventId, pastEventId],
    );

    await db.none(
      `DELETE FROM events
       WHERE id IN ($1, $2, $3)`,
      [eventId, otherEventId, pastEventId],
    );
  }

  if (venueId) {
    await db.none("DELETE FROM venues WHERE id = $1", [venueId]);
  }

  if (categoryId) {
    await db.none("DELETE FROM categories WHERE id = $1", [categoryId]);
  }
});

function validPurchase() {
  return {
    eventId,
    items: [
      {
        ticketId: generalTicketId,
        quantity: 2,
      },
    ],
    paymentToken: "test_success",
  };
}

function purchase(overrides: Record<string, unknown> = {}) {
  return request(app)
    .post("/api/bookings")
    .set("Authorization", `Bearer ${accessToken}`)
    .send({
      ...validPurchase(),
      ...overrides,
    });
}

async function countBookings(): Promise<number> {
  const result = await db.one<{ count: number }>(
    `SELECT COUNT(*)::int AS count
     FROM bookings
     WHERE user_id = $1`,
    [userId],
  );

  return result.count;
}

describe("POST /api/bookings", () => {
  it("should purchase tickets successfully", async () => {
    const response = await purchase();

    expect(response.status).toBe(201);

    expect(response.body).toMatchObject({
      success: true,
      message: "Booking created successfully",
      data: {
        id: expect.any(String),
        userId,
        eventId,
        status: "confirmed",
        totalPrice: 10000,
        createdAt: expect.any(String),
        items: [
          {
            ticketId: generalTicketId,
            quantity: 2,
            unitPrice: 5000,
            totalPrice: 10000,
          },
        ],
      },
    });

    expect(await countBookings()).toBe(1);
  });

  it("should purchase different ticket types in one booking", async () => {
    const response = await purchase({
      items: [
        {
          ticketId: generalTicketId,
          quantity: 1,
        },
        {
          ticketId: vipTicketId,
          quantity: 1,
        },
      ],
    });

    expect(response.status).toBe(201);
    expect(response.body.data.totalPrice).toBe(17000);
    expect(response.body.data.status).toBe("confirmed");

    expect(response.body.data.items).toHaveLength(2);

    expect(response.body.data.items).toEqual(
      expect.arrayContaining([
        {
          ticketId: generalTicketId,
          quantity: 1,
          unitPrice: 5000,
          totalPrice: 5000,
        },
        {
          ticketId: vipTicketId,
          quantity: 1,
          unitPrice: 12000,
          totalPrice: 12000,
        },
      ]),
    );

    expect(await countBookings()).toBe(1);

    const savedItems = await db.manyOrNone<{
      ticket_id: string;
      quantity: number;
    }>(
      `SELECT ticket_id, quantity
       FROM booking_items
       WHERE booking_id = $1`,
      [response.body.data.id],
    );

    expect(savedItems).toHaveLength(2);

    expect(savedItems).toEqual(
      expect.arrayContaining([
        {
          ticket_id: generalTicketId,
          quantity: 1,
        },
        {
          ticket_id: vipTicketId,
          quantity: 1,
        },
      ]),
    );
  });

  it("should reject requests without an access token", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .send(validPurchase());

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("should reject requests with an invalid access token", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .set("Authorization", "Bearer invalid.jwt.token")
      .send(validPurchase());

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("should reject requests with missing required fields", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it.each([0, -1, 1.5, "2"])(
    "should reject invalid ticket quantity %s",
    async (quantity) => {
      const response = await purchase({
        items: [
          {
            ticketId: generalTicketId,
            quantity,
          },
        ],
      });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    },
  );

  it("should reject an empty items array", async () => {
    const response = await purchase({
      items: [],
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("should reject duplicate ticket types", async () => {
    const response = await purchase({
      items: [
        {
          ticketId: generalTicketId,
          quantity: 1,
        },
        {
          ticketId: generalTicketId,
          quantity: 2,
        },
      ],
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("should reject an invalid event UUID", async () => {
    const response = await purchase({
      eventId: "invalid-uuid",
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("should reject an invalid ticket UUID", async () => {
    const response = await purchase({
      items: [
        {
          ticketId: "invalid-uuid",
          quantity: 1,
        },
      ],
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("should reject an invalid payment token", async () => {
    const response = await purchase({
      paymentToken: "invalid-payment",
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("should return 404 when a ticket type does not exist", async () => {
    const response = await purchase({
      items: [
        {
          ticketId: randomUUID(),
          quantity: 1,
        },
      ],
    });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
    expect(await countBookings()).toBe(0);
  });

  it("should reject tickets belonging to another event", async () => {
    const response = await purchase({
      eventId: otherEventId,
    });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
    expect(await countBookings()).toBe(0);
  });

  it("should reject purchases when not enough tickets are available", async () => {
    const response = await purchase({
      items: [
        {
          ticketId: generalTicketId,
          quantity: 11,
        },
      ],
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CONFLICT");
    expect(await countBookings()).toBe(0);
  });

  it("should reject purchases for past events", async () => {
    const response = await purchase({
      eventId: pastEventId,
      items: [
        {
          ticketId: pastTicketId,
          quantity: 1,
        },
      ],
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CONFLICT");
    expect(await countBookings()).toBe(0);
  });

  it("should not create a booking when payment is declined", async () => {
    const response = await purchase({
      paymentToken: "test_declined",
    });

    expect(response.status).toBe(402);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("PAYMENT_FAILED");
    expect(await countBookings()).toBe(0);
  });

  it("should update ticket availability after a purchase", async () => {
    const bookingResponse = await purchase({
      items: [
        {
          ticketId: generalTicketId,
          quantity: 2,
        },
        {
          ticketId: vipTicketId,
          quantity: 1,
        },
      ],
    });

    expect(bookingResponse.status).toBe(201);

    const response = await request(app).get(`/api/events/${eventId}`);

    expect(response.status).toBe(200);

    expect(response.body.data.tickets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: generalTicketId,
          availableTickets: 8,
        }),
        expect.objectContaining({
          id: vipTicketId,
          availableTickets: 4,
        }),
      ]),
    );
  });

  it("should reject the entire booking if one ticket type is unavailable", async () => {
    const response = await purchase({
      items: [
        {
          ticketId: generalTicketId,
          quantity: 1,
        },
        {
          ticketId: vipTicketId,
          quantity: 6,
        },
      ],
    });

    expect(response.status).toBe(409);
    expect(await countBookings()).toBe(0);

    const eventResponse = await request(app).get(`/api/events/${eventId}`);

    expect(eventResponse.status).toBe(200);

    expect(eventResponse.body.data.tickets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: generalTicketId,
          availableTickets: 10,
        }),
        expect.objectContaining({
          id: vipTicketId,
          availableTickets: 5,
        }),
      ]),
    );
  });

  it("should prevent overselling during concurrent purchases", async () => {
    const items = [
      {
        ticketId: generalTicketId,
        quantity: 7,
      },
      {
        ticketId: vipTicketId,
        quantity: 3,
      },
    ];

    const responses = await Promise.all([
      purchase({ items }),
      purchase({ items: [...items].reverse() }),
    ]);

    const statuses = responses
      .map((response) => response.status)
      .sort((a, b) => a - b);

    expect(statuses).toEqual([201, 409]);
    expect(await countBookings()).toBe(1);

    const eventResponse = await request(app).get(`/api/events/${eventId}`);

    expect(eventResponse.status).toBe(200);

    expect(eventResponse.body.data.tickets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: generalTicketId,
          availableTickets: 3,
        }),
        expect.objectContaining({
          id: vipTicketId,
          availableTickets: 2,
        }),
      ]),
    );
  });
});
