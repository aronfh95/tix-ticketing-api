import express from "express";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

// Parse incoming JSON requests
app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    message: "Tix API is running",
  });
});

// Handle unknown routes
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: "NOT_FOUND",
      message: "Route not found",
    },
  });
});

// Handle application errors
app.use(errorHandler);

export default app;
