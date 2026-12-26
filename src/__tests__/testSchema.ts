import { z } from "zod";

export const testSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.email("Invalid email address"),
});

export const testParamsSchema = z.object({
  id: z.uuid("Invalid event ID"),
});

export const testQuerySchema = z.object({
  page: z.coerce.number().int().min(1),
  limit: z.coerce.number().int().min(1).max(100),
});
