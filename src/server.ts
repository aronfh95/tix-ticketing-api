import app from "./app.js";
import { testConnection } from "./db/connection.js";

const PORT = Number(process.env.PORT ?? 3000);

async function startServer(): Promise<void> {
  try {
    // Verify database connection before starting the server
    await testConnection();

    app.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
    });
  } catch (error: unknown) {
    console.error("❌ Failed to start server:", error);
    process.exitCode = 1;
  }
}

void startServer();
