import { z } from "zod";
export const MAX_INT = 2147483647;
export const idParamSchema = z.object({
    id: z
        .string()
        .regex(/^[1-9]\d*$/, "Must be a positive integer")
        .refine((v) => Number(v) <= MAX_INT, "Id is too large"),
});
