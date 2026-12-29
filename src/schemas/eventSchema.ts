import { z } from "zod";

export const eventQuerySchema = z
  .object({
    category: z.string().trim().min(1).optional(),

    city: z.string().trim().min(1).optional(),

    venue: z.uuid().optional(),

    startDate: z.iso.datetime({ offset: true }).optional(),

    endDate: z.iso.datetime({ offset: true }).optional(),

    sortBy: z.enum(["date", "price", "popularity"]).default("date"),

    sortOrder: z.enum(["asc", "desc"]).default("asc"),
  })
  .strict()
  .refine(
    (data) =>
      !data.startDate ||
      !data.endDate ||
      new Date(data.startDate) <= new Date(data.endDate),
    {
      message: "startDate must be before or equal to endDate",
      path: ["endDate"],
    },
  );

export type EventQuery = z.infer<typeof eventQuerySchema>;

export const eventIdParamSchema = z
  .object({
    id: z.uuid(),
  })
  .strict();

export type EventIdParams = z.infer<typeof eventIdParamSchema>;
