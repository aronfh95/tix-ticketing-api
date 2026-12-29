import { z } from "zod";

export const venueIdParamSchema = z
  .object({
    id: z.uuid(),
  })
  .strict();

export type VenueIdParams = z.infer<typeof venueIdParamSchema>;
