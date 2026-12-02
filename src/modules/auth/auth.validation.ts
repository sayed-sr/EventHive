import { z } from "zod";

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),

  email: z.string().trim().toLowerCase().email("Must be a valid email"),


  password: z.string().min(6, "Must be at least 6 characters"),

role: z.enum(["attendee", "organizer"]).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Must be a valid email"),

  password: z.string().min(1, "Password is required"),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;