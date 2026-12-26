import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";

import { validate } from "../../middleware/validate.js";
import { errorHandler } from "../../middleware/errorHandler.js";
import { testParamsSchema, testQuerySchema, testSchema } from "./testSchema.js";

const app = express();

app.use(express.json());

app.post("/test", validate(testSchema), (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Validation successful",
  });
});

app.get("/test/:id", validate(testParamsSchema, "params"), (req, res) => {
  res.status(200).json({
    success: true,
    id: req.params.id,
  });
});

app.get("/test-query", validate(testQuerySchema, "query"), (_req, res) => {
  const { page, limit } = res.locals.query;

  res.status(200).json({
    success: true,
    page,
    limit,
  });
});

app.get("/test-error", (_req, _res, next) => {
  next(new Error("Sensitive database connection details"));
});

app.use(errorHandler);

describe("POST /test - Body validation", () => {
  it("should accept valid request data", async () => {
    const response = await request(app).post("/test").send({
      name: "John",
      email: "john@example.com",
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "Validation successful",
    });
  });

  it("should reject invalid request data", async () => {
    const response = await request(app).post("/test").send({
      name: "",
      email: "invalid-email",
    });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request data",
        details: [
          {
            field: "name",
            message: "Name is required",
          },
          {
            field: "email",
            message: "Invalid email address",
          },
        ],
      },
    });
  });
});

describe("GET /test/:id - Route parameter validation", () => {
  it("should accept a valid UUID", async () => {
    const id = "550e8400-e29b-41d4-a716-446655440000";

    const response = await request(app).get(`/test/${id}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      id,
    });
  });

  it("should reject an invalid UUID", async () => {
    const response = await request(app).get("/test/invalid-id");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("GET /test-query - Query parameter validation", () => {
  it("should accept and transform valid query parameters", async () => {
    const response = await request(app)
      .get("/test-query")
      .query({ page: 2, limit: 10 });

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      success: true,
      page: 2,
      limit: 10,
    });
  });

  it("should reject invalid query parameters", async () => {
    const response = await request(app)
      .get("/test-query")
      .query({ page: 0, limit: 200 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("Error handling", () => {
  it("should return 500 without exposing internal error details", async () => {
    const response = await request(app).get("/test-error");

    expect(response.status).toBe(500);

    expect(response.body).toEqual({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred",
      },
    });

    expect(JSON.stringify(response.body)).not.toContain(
      "Sensitive database connection details",
    );
  });

  it("should return 400 for malformed JSON", async () => {
    const response = await request(app)
      .post("/test")
      .set("Content-Type", "application/json")
      .send('{"name": "John",');

    expect(response.status).toBe(400);

    expect(response.body).toEqual({
      success: false,
      error: {
        code: "INVALID_JSON",
        message: "Invalid JSON request body",
      },
    });
  });
});
