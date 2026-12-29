import { describe, it, expect } from "vitest";
import express from "express";
import request from "supertest";
import { requireAuth } from "../../middleware/authMiddleware.js";
import jwt from "jsonwebtoken";

const app = express();

app.get("/protected", requireAuth, (_req, res) => {
  res.status(200).json({
    success: true,
    user: res.locals.user,
  });
});

describe("JWT authentication middleware", () => {
  // Test 1: Missing authorization header
  it("should reject requests without an authorization header", async () => {
    const response = await request(app).get("/protected");

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
    expect(response.body.error.message).toBe("Authentication required");
  });

  // Test 2: Invalid JWT
  it("should reject requests with an invalid JWT", async () => {
    const response = await request(app)
      .get("/protected")
      .set("Authorization", "Bearer invalid.jwt.token");

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
    expect(response.body.error.message).toBe("Invalid or expired token");
  });

  // Test 3: Expired JWT
  it("should reject requests with an expired JWT", async () => {
    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new Error("Missing JWT_SECRET in test environment");
    }

    const expiredToken = jwt.sign({}, secret, {
      subject: "test-user-id",
      expiresIn: -1,
      algorithm: "HS256",
    });

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${expiredToken}`);

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
    expect(response.body.error.message).toBe("Invalid or expired token");
  });

  // Test 4: Valid JWT
  it("should allow requests with a valid JWT", async () => {
    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new Error("Missing JWT_SECRET in test environment");
    }

    const userId = "550e8400-e29b-41d4-a716-446655440000";

    const token = jwt.sign({}, secret, {
      subject: userId,
      expiresIn: "1h",
      algorithm: "HS256",
    });

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.user).toEqual({
      id: userId,
    });
  });

  // Test 5: Invalid authorization scheme
  it("should reject requests with an invalid authorization scheme", async () => {
    const response = await request(app)
      .get("/protected")
      .set("Authorization", "Basic some-token");

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
    expect(response.body.error.message).toBe("Invalid authorization header");
  });
});
