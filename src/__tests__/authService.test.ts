import { describe, it, expect, vi } from "vitest";
import { registerUser } from "../services/authService.js";
import { ConflictError } from "../errors/ConflictError.js";
import { findUserByEmail, createUser } from "../models/userModel.js";

vi.mock("../models/userModel.js", () => ({
  findUserByEmail: vi.fn(),
  createUser: vi.fn(),
}));

vi.mock("../utils/passwordUtils.js", () => ({
  hashPassword: vi.fn().mockResolvedValue("mocked-password-hash"),
}));

describe("registerUser service", () => {
  it("should convert PostgreSQL unique constraint error into ConflictError", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue(null);

    vi.mocked(createUser).mockRejectedValue({
      code: "23505",
      constraint: "users_email_key",
    });

    const input = {
      name: "Test User",
      email: "test@example.com",
      password: "TestPassword123!",
    };

    await expect(registerUser(input)).rejects.toMatchObject({
      name: "ConflictError",
      statusCode: 409,
      code: "CONFLICT",
      message: "Email is already registered",
    });
  });
});
