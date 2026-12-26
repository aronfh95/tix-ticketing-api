import type { RequestHandler } from "express";
import type { RegisterInput } from "../schemas/authSchema.js";
import { registerUser } from "../services/authService.js";

export const register: RequestHandler = async (req, res) => {
  const input = res.locals.body as RegisterInput;

  const user = await registerUser(input);

  res.status(201).json({
    success: true,
    message: "User registered successfully",
    data: user,
  });
};
