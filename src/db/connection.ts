import pgPromise from "pg-promise";
import dotenv from "dotenv";

dotenv.config();

// Validate required environment variables
function getRequiredEnv(name: string): string {
  const value = process.env[name];

  if (value === undefined || value.trim() === "") {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

if (process.env.NODE_ENV === "test") {
  if (process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not allowed in test environment");
  }

  if (process.env.DB_NAME !== "tix_test_db") {
    throw new Error("Tests must use tix_test_db");
  }
}
// Initialize pg-promise
const pgp = pgPromise({});

// Validate database port
const port = Number(process.env.DB_PORT ?? 5432);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("Invalid DB_PORT: must be between 1 and 65535");
}

// Configure database connection
const db = process.env.DATABASE_URL
  ? pgp(process.env.DATABASE_URL)
  : pgp({
      host: getRequiredEnv("DB_HOST"),
      port,
      database: getRequiredEnv("DB_NAME"),
      user: getRequiredEnv("DB_USER"),
      password: process.env.DB_PASSWORD ?? "",
    });

// Test database connection
export async function testConnection(): Promise<void> {
  try {
    await db.one("SELECT 1 AS connected");
    console.log("✅ Connected to PostgreSQL database");
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);

    console.error("❌ Database connection error:", message);
    throw error;
  }
}

export default db;
