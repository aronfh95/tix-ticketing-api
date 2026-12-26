import db from "../db/connection.js";

export interface User {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: Date;
  updated_at: Date;
}

export async function findUserByEmail(email: string): Promise<User | null> {
  const user = await db.oneOrNone<User>(
    `SELECT id, name, email, password_hash, created_at, updated_at
    FROM users
    WHERE email = $1`,
    [email],
  );

  return user;
}

export type CreateUserInput = Pick<User, "name" | "email" | "password_hash">;

export type PublicUser = Omit<User, "password_hash">;

export async function createUser(input: CreateUserInput): Promise<PublicUser> {
  const { name, email, password_hash } = input;

  const user = await db.one<PublicUser>(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, name, email, created_at, updated_at`,
    [name, email, password_hash],
  );

  return user;
}
