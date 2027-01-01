import { z } from "zod";

export const purchaseTicketsSchema = z
  .object({
    eventId: z.uuid().transform((id) => id.toLowerCase()),

    items: z
      .array(
        z
          .object({
            ticketId: z.uuid().transform((id) => id.toLowerCase()),
            quantity: z.number().int().positive().max(2147483647),
          })
          .strict(),
      )
      .min(1)
      .max(100)
      .refine(
        (items) =>
          new Set(items.map((item) => item.ticketId)).size === items.length,
        {
          message: "Duplicate ticket types are not allowed",
        },
      ),

    paymentToken: z.enum(["test_success", "test_declined"]),
  })
  .strict();

export type PurchaseTicketsBody = z.infer<typeof purchaseTicketsSchema>;

export const bookingIdSchema = z
  .object({
    id: z.uuid(),
  })
  .strict();

export type BookingIdParams = z.infer<typeof bookingIdSchema>;
