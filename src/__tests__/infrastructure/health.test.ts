import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../../app.js";

describe("GET /health", () => {
  it("should return 200 and API health status", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      status: "ok",
      message: "Tix API is running",
    });
  });
});

describe("404 Not Found", () => {
  it("should return 404 for unknown routes", async () => {
    const response = await request(app).get("/api/does-not-exist");

    expect(response.status).toBe(404);

    expect(response.body).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "Route not found",
      },
    });
  });
});
