import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/AppError";

const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }

  if (typeof err === "object" && err !== null) {
    const e = err as { type?: string; code?: string };

    // Malformed JSON body
    if (e.type === "entity.parse.failed") {
      return res
        .status(400)
        .json({ success: false, message: "Invalid JSON in request body" });
    }

    // PostgreSQL errors (never expose raw SQL errors)
    if (e.code === "23505") {
      return res
        .status(409)
        .json({ success: false, message: "Resource already exists" });
    }
    if (["23503", "23514", "22P02", "22003", "22007", "22008"].includes(e.code ?? "")) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid request data" });
    }
  }

  console.error(err);
  res.status(500).json({ success: false, message: "Internal Server Error" });
};

export default errorHandler;