import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { registerSchema } from "../schemas/authSchema.js";
import { register } from "../controllers/authController.js";

const router = Router();

router.post("/register", validate(registerSchema), register);

export default router;
