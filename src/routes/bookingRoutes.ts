import { Router } from "express";

import { createBooking } from "../controllers/bookingController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validate } from "../middleware/validate.js";
import { purchaseTicketsSchema } from "../schemas/bookingSchema.js";

const router = Router();

router.post("/", requireAuth, validate(purchaseTicketsSchema), createBooking);

export default router;
