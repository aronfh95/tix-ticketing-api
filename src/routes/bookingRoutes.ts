import { Router } from "express";

import {
  createBooking,
  listBookings,
} from "../controllers/bookingController.js";

import { requireAuth } from "../middleware/authMiddleware.js";
import { validate } from "../middleware/validate.js";
import { purchaseTicketsSchema } from "../schemas/bookingSchema.js";

const router = Router();

router.get("/", requireAuth, listBookings);

router.post("/", requireAuth, validate(purchaseTicketsSchema), createBooking);

export default router;
