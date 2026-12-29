import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import app from "../../app.js";
import db from "../../db/connection.js";

let testVenueId: string;
let otherVenueId: string;
let emptyVenueId: string;
let testCategoryId: string;
let upcomingEventId: string;
let pastEventId: string;
let otherVenueEventId: string;
let secondUpcomingEventId: string;

beforeAll(async () => {
  const venue = await db.one<{ id: string }>(
    `INSERT INTO venues (name, address, city, capacity)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    ["UC3 Test Venue", "Test Street 10", "Reykjavík", 500],
  );

  testVenueId = venue.id;

  const otherVenue = await db.one<{ id: string }>(
    `INSERT INTO venues (name, address, city, capacity)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    ["UC3 Other Venue", "Other Street 20", "Akureyri", 300],
  );

  otherVenueId = otherVenue.id;

  const emptyVenue = await db.one<{ id: string }>(
    `INSERT INTO venues (name, address, city, capacity)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    ["UC3 Empty Venue", "Empty Street 30", "Selfoss", 200],
  );

  emptyVenueId = emptyVenue.id;

  const category = await db.one<{ id: string }>(
    `INSERT INTO categories (name)
     VALUES ($1)
     RETURNING id`,
    ["UC3 Test Category"],
  );

  testCategoryId = category.id;

  const upcomingEvent = await db.one<{ id: string }>(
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
      "UC3 Upcoming Concert",
      "An upcoming concert for venue testing",
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      testVenueId,
      testCategoryId,
    ],
  );

  upcomingEventId = upcomingEvent.id;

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
      "UC3 Past Concert",
      "A past concert for venue testing",
      new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      testVenueId,
      testCategoryId,
    ],
  );

  pastEventId = pastEvent.id;

  const otherVenueEvent = await db.one<{ id: string }>(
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
      "UC3 Other Venue Concert",
      "A concert at another venue",
      new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      otherVenueId,
      testCategoryId,
    ],
  );

  otherVenueEventId = otherVenueEvent.id;

  const secondUpcomingEvent = await db.one<{ id: string }>(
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
      "UC3 Second Upcoming Concert",
      "Another upcoming concert",
      new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      otherVenueId,
      testCategoryId,
    ],
  );

  secondUpcomingEventId = secondUpcomingEvent.id;
});

afterAll(async () => {
  await db.none(
    `DELETE FROM events
     WHERE id IN ($1, $2, $3, $4)`,
    [upcomingEventId, pastEventId, otherVenueEventId, secondUpcomingEventId],
  );

  await db.none(
    `DELETE FROM venues
     WHERE id IN ($1, $2, $3)`,
    [testVenueId, otherVenueId, emptyVenueId],
  );

  await db.none(
    `DELETE FROM categories
     WHERE id = $1`,
    [testCategoryId],
  );
});

describe("GET /api/venues/:id", () => {
  it("should return venue details with upcoming events", async () => {
    const response = await request(app).get(`/api/venues/${testVenueId}`);

    expect(response.status).toBe(200);

    expect(response.body).toMatchObject({
      success: true,
      message: "Venue retrieved successfully",
      data: {
        id: testVenueId,
        name: "UC3 Test Venue",
        address: "Test Street 10",
        city: "Reykjavík",
        capacity: 500,
      },
    });

    expect(response.body.data.upcomingEvents).toEqual([
      {
        id: upcomingEventId,
        title: "UC3 Upcoming Concert",
        startsAt: expect.any(String),
      },
    ]);
  });

  it("should return only upcoming events", async () => {
    const response = await request(app).get(`/api/venues/${testVenueId}`);

    expect(response.status).toBe(200);

    const events = response.body.data.upcomingEvents;

    expect(events).toHaveLength(1);

    expect(
      events.some((event: { id: string }) => event.id === upcomingEventId),
    ).toBe(true);

    expect(
      events.some((event: { id: string }) => event.id === pastEventId),
    ).toBe(false);
  });

  it("should not include events from other venues", async () => {
    const response = await request(app).get(`/api/venues/${testVenueId}`);

    expect(response.status).toBe(200);

    const events = response.body.data.upcomingEvents;

    expect(
      events.some((event: { id: string }) => event.id === otherVenueEventId),
    ).toBe(false);

    expect(
      events.some(
        (event: { id: string }) => event.id === secondUpcomingEventId,
      ),
    ).toBe(false);
  });

  it("should return upcoming events ordered by start date", async () => {
    const response = await request(app).get(`/api/venues/${otherVenueId}`);

    expect(response.status).toBe(200);

    expect(response.body.data.upcomingEvents).toEqual([
      {
        id: otherVenueEventId,
        title: "UC3 Other Venue Concert",
        startsAt: expect.any(String),
      },
      {
        id: secondUpcomingEventId,
        title: "UC3 Second Upcoming Concert",
        startsAt: expect.any(String),
      },
    ]);
  });

  it("should return an empty array when venue has no upcoming events", async () => {
    const response = await request(app).get(`/api/venues/${emptyVenueId}`);

    expect(response.status).toBe(200);

    expect(response.body.data.upcomingEvents).toEqual([]);
  });

  it("should return 404 when venue does not exist", async () => {
    const nonExistingVenueId = randomUUID();

    const response = await request(app).get(
      `/api/venues/${nonExistingVenueId}`,
    );

    expect(response.status).toBe(404);

    expect(response.body).toEqual({
      success: false,
      message: "Venue not found",
    });
  });

  it("should return 400 when venue ID is invalid", async () => {
    const response = await request(app).get("/api/venues/invalid-id");

    expect(response.status).toBe(400);

    expect(response.body.success).toBe(false);
  });
});
