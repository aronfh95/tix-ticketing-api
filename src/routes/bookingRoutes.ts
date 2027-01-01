import { Router } from "express";

import {
  createBooking,
  listBookings,
  cancelUserBooking,
} from "../controllers/bookingController.js";

import { requireAuth } from "../middleware/authMiddleware.js";
import { validate } from "../middleware/validate.js";

import {
  purchaseTicketsSchema,
  bookingIdSchema,
} from "../schemas/bookingSchema.js";

const router = Router();

router.get("/", requireAuth, listBookings);

router.post("/", requireAuth, validate(purchaseTicketsSchema), createBooking);

router.delete(
  "/:id",
  requireAuth,
  validate(bookingIdSchema, "params"),
  cancelUserBooking,
);

export default router;
