import { z } from "zod";
import { MAX_INT } from "../../utils/common.validation";

const dateSchema = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), "Must be a valid date")
  .transform((v) =>{

    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? v : d.toISOString();
  });

export const createEventSchema = z.object({

  title: z.string().trim().min(1, "Title is required"),
  description: z.string().trim().min(1, "Description is required"),

  category: z.string().trim().min(1, "Category is required"),

  date: dateSchema,
  location: z.string().trim().min(1, "Location is required"),

  total_seats: z
    .number()
    .int("Must be an integer")
    .min(1, "Must be at least 1")

    .max(MAX_INT, "Value is too large"),
  price: z.number().min(0, "Must be 0 or greater").max(99999999.99, "Value is too large"),

});

export const updateEventSchema = createEventSchema

  .partial()

  .refine((data) => Object.keys(data).length > 0, "At least one field is required");


export type CreateEventInput = z.infer<typeof createEventSchema>;

export type UpdateEventInput = z.infer<typeof updateEventSchema>;