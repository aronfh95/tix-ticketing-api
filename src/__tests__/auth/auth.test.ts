import { describe, it, expect, afterEach } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";

import app from "../../app.js";
import db from "../../db/connection.js";

describe("POST /api/auth/register", () => {
  const createdUserEmails: string[] = [];

  afterEach(async () => {
    for (const email of createdUserEmails) {
      await db.none("DELETE FROM users WHERE email = $1", [email]);
    }

    createdUserEmails.length = 0;
  });

  // Test 1: Missing required fields
  it("should reject registration with missing fields", async () => {
    const response = await request(app).post("/api/auth/register").send({});

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  // Test 2: Successful registration
  it("should register a new user successfully", async () => {
    const email = `test-${randomUUID()}@example.com`;
    const password = "TestPassword123!";

    createdUserEmails.push(email);

    const response = await request(app).post("/api/auth/register").send({
      name: "Test User",
      email,
      password,
    });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.email).toBe(email);

    expect(response.body.data).not.toHaveProperty("password");
    expect(response.body.data).not.toHaveProperty("password_hash");

    const savedUser = await db.one<{
      email: string;
      password_hash: string;
    }>("SELECT email, password_hash FROM users WHERE email = $1", [email]);

    expect(savedUser.email).toBe(email);
    expect(savedUser.password_hash).not.toBe(password);

    const passwordMatches = await bcrypt.compare(
      password,
      savedUser.password_hash,
    );

    expect(passwordMatches).toBe(true);
  });

  // Test 3: Duplicate email
  it("should reject registration with duplicate email", async () => {
    const email = `test-${randomUUID()}@example.com`;
    const password = "TestPassword123!";

    createdUserEmails.push(email);

    const userData = {
      name: "Test User",
      email,
      password,
    };

    const firstResponse = await request(app)
      .post("/api/auth/register")
      .send(userData);

    expect(firstResponse.status).toBe(201);

    const secondResponse = await request(app)
      .post("/api/auth/register")
      .send(userData);

    expect(secondResponse.status).toBe(409);
    expect(secondResponse.body.success).toBe(false);
    expect(secondResponse.body.error.code).toBe("CONFLICT");
    expect(secondResponse.body.error.message).toBe(
      "Email is already registered",
    );
  });
});
