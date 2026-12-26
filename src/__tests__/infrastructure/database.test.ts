import { describe, it, expect } from "vitest";
import db from "../../db/connection.js";

describe("Database connection", () => {
  it("should connect to the test database", async () => {
    const result = await db.one<{ database_name: string }>(
      "SELECT current_database() AS database_name",
    );

    expect(result.database_name).toBe("tix_test_db");
  });
});
