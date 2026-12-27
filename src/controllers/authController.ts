import type { RequestHandler } from "express";
import type { LoginInput, RegisterInput } from "../schemas/authSchema.js";
import { loginUser, registerUser } from "../services/authService.js";

export const register: RequestHandler = async (req, res) => {
  const input = res.locals.body as RegisterInput;

  const user = await registerUser(input);

  res.status(201).json({
    success: true,
    message: "User registered successfully",
    data: user,
  });
};

export const login: RequestHandler = async (_req, res) => {
  const input = res.locals.body as LoginInput;

  const result = await loginUser(input);

  if (!result) {
    res.status(401).json({
      success: false,
      error: {
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password",
      },
    });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Login successful",
    data: result,
  });
};
