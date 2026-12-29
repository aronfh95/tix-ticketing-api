import { Router } from "express";
import { getEventDetails, listEvents } from "../controllers/eventController.js";
import { validate } from "../middleware/validate.js";
import {
  eventIdParamSchema,
  eventQuerySchema,
} from "../schemas/eventSchema.js";

const router = Router();

router.get("/", validate(eventQuerySchema, "query"), listEvents);
router.get("/:id", validate(eventIdParamSchema, "params"), getEventDetails);

export default router;
