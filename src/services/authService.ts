import type { RegisterInput } from "../schemas/authSchema.js";
import { findUserByEmail, createUser } from "../models/userModel.js";
import type { PublicUser } from "../models/userModel.js";
import { hashPassword } from "../utils/passwordUtils.js";
import { ConflictError } from "../errors/ConflictError.js";

export async function registerUser(input: RegisterInput): Promise<PublicUser> {
  const existingUser = await findUserByEmail(input.email);

  if (existingUser) {
    throw new ConflictError("Email is already registered");
  }

  const passwordHash = await hashPassword(input.password);

  try {
    const newUser = await createUser({
      name: input.name,
      email: input.email,
      password_hash: passwordHash,
    });

    return newUser;
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505" &&
      "constraint" in error &&
      error.constraint === "users_email_key"
    ) {
      throw new ConflictError("Email is already registered");
    }

    throw error;
  }
}
