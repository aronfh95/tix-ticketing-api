import type { RequestHandler } from "express";
import type { ZodType } from "zod";

type ValidationTarget = "body" | "params" | "query";

export function validate(
  schema: ZodType,
  target: ValidationTarget = "body",
): RequestHandler {
  return async (req, res, next) => {
    const result = await schema.safeParseAsync(req[target]);

    if (!result.success) {
      next(result.error);
      return;
    }

    res.locals[target] = result.data;

    next();
  };
}
