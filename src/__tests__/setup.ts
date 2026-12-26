import { config } from "dotenv";

config({ path: ".env.test", override: true });

if (process.env.NODE_ENV !== "test") {
  throw new Error("Tests must run with NODE_ENV=test");
}

if (process.env.DB_NAME !== "tix_test_db") {
  throw new Error("Tests must use tix_test_db");
}

if (process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must not be set during tests");
}
