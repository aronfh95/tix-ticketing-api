import { Router } from "express";
import { getVenueDetails } from "../controllers/venueController.js";
import { validate } from "../middleware/validate.js";
import { venueIdParamSchema } from "../schemas/venueSchema.js";

const router = Router();

router.get("/:id", validate(venueIdParamSchema, "params"), getVenueDetails);

export default router;
