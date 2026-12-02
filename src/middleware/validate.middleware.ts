import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { AppError, type FieldError } from "../utils/AppError";

type Source = "body" | "params" | "query";

const validate =
  (schema: ZodType, source: Source = "body") =>
  (req: Request, _res: Response, next: NextFunction) => {
    const input = source === "body" ? (req.body ?? {}) : req[source];
    const result = schema.safeParse(input);

    if (!result.success) {
      const errors: FieldError[] = result.error.issues.map((issue) => ({
        field: issue.path.map(String).join(".") || source,
        message: issue.message,
      }));
      throw new AppError(400, "Validation Error", errors);
    }

    // Express 5: req.query / req.params are read-only, only replace the body
    if (source === "body") {
      req.body = result.data;
    }
    next();
  };

export default validate;