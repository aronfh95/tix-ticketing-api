import { describe, it, expect, afterEach } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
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

describe("POST /api/auth/login", () => {
  // Test 4: Successful login
  it("should login successfully with valid credentials", async () => {
    const email = `test-${randomUUID()}@example.com`;
    const password = "TestPassword123!";

    try {
      const registerResponse = await request(app)
        .post("/api/auth/register")
        .send({
          name: "Test User",
          email,
          password,
        });

      expect(registerResponse.status).toBe(201);

      const response = await request(app)
        .post("/api/auth/login")
        .send({ email, password });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user.email).toBe(email);
      expect(response.body.data.accessToken).toEqual(expect.any(String));
      const accessToken = response.body.data.accessToken as string;

      const secret = process.env.JWT_SECRET;

      if (!secret) {
        throw new Error("Missing JWT_SECRET in test environment");
      }

      const decoded = jwt.verify(accessToken, secret, {
        algorithms: ["HS256"],
      });

      if (typeof decoded === "string") {
        throw new Error("Unexpected JWT payload");
      }

      expect(decoded.sub).toBe(response.body.data.user.id);
      expect(decoded.iat).toEqual(expect.any(Number));
      expect(decoded.exp).toEqual(expect.any(Number));
      expect(decoded.exp! - decoded.iat!).toBe(60 * 60);
      expect(response.body.data.user).not.toHaveProperty("password");
      expect(response.body.data.user).not.toHaveProperty("password_hash");
    } finally {
      await db.none("DELETE FROM users WHERE email = $1", [email]);
    }
  });

  // Test 5: Incorrect password
  it("should reject login with incorrect password", async () => {
    const email = `test-${randomUUID()}@example.com`;
    const password = "TestPassword123!";

    try {
      const registerResponse = await request(app)
        .post("/api/auth/register")
        .send({
          name: "Test User",
          email,
          password,
        });

      expect(registerResponse.status).toBe(201);

      const response = await request(app).post("/api/auth/login").send({
        email,
        password: "WrongPassword123!",
      });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe("INVALID_CREDENTIALS");
      expect(response.body.error.message).toBe("Invalid email or password");
      expect(response.body).not.toHaveProperty("data");
    } finally {
      await db.none("DELETE FROM users WHERE email = $1", [email]);
    }
  });
});

// Test 6: Non-existent user
it("should reject login with non-existent email", async () => {
  const email = `nonexistent-${randomUUID()}@example.com`;

  const response = await request(app).post("/api/auth/login").send({
    email,
    password: "TestPassword123!",
  });

  expect(response.status).toBe(401);
  expect(response.body.success).toBe(false);
  expect(response.body.error.code).toBe("INVALID_CREDENTIALS");
  expect(response.body.error.message).toBe("Invalid email or password");
  expect(response.body).not.toHaveProperty("data");
});

// Test 7: Invalid login input
it("should reject login with invalid input", async () => {
  const response = await request(app).post("/api/auth/login").send({
    email: "not-an-email",
    password: "",
  });

  expect(response.status).toBe(400);
  expect(response.body.success).toBe(false);
  expect(response.body.error.code).toBe("VALIDATION_ERROR");
  expect(response.body).not.toHaveProperty("data");
});
