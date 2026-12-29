import { Router } from "express";
import { listEvents } from "../controllers/eventController.js";
import { validate } from "../middleware/validate.js";
import { eventQuerySchema } from "../schemas/eventSchema.js";

const router = Router();

router.get("/", validate(eventQuerySchema, "query"), listEvents);

export default router;
