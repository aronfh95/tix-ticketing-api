import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";

import { verifyAccessToken } from "../utils/tokenUtils.js";
import type { AuthenticatedUser } from "../types/authTypes.js";

export const requireAuth: RequestHandler = (req, res, next) => {
  const authorization = req.headers.authorization;

  if (!authorization) {
    res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication required",
      },
    });
    return;
  }

  const [scheme, token, ...extra] = authorization.split(" ");

  if (scheme !== "Bearer" || !token || extra.length > 0) {
    res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Invalid authorization header",
      },
    });
    return;
  }

  try {
    const userId = verifyAccessToken(token);

    const user: AuthenticatedUser = {
      id: userId,
    };

    res.locals.user = user;

    next();
  } catch (error: unknown) {
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Invalid or expired token",
        },
      });
      return;
    }

    next(error);
  }
};
