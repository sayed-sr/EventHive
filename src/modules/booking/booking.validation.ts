import { z } from "zod";
import { MAX_INT } from "../../utils/common.validation";

export const createBookingSchema = z.object({
  event_id: z
    .number()
    .int("Must be an integer")
    .min(1, "Must be at least 1")

    .max(MAX_INT, "Value is too large"),


  tickets_booked: z
    .number()
    
    .int("Must be an integer")
    .min(1, "Must be at least 1")
    .max(MAX_INT, "Value is too large"),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;