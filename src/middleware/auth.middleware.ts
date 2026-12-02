import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { ROLES, type Role } from "../types";
import { AppError } from "../utils/AppError";

// auth()            -> any authenticated user
// auth("organizer") -> organizer only
const auth = (...roles: Role[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header) {
      throw new AppError(401, "Unauthorized: token is missing");
    }

    // Accepts both "Bearer <token>" and "<token>"
    const token = header.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      throw new AppError(401, "Unauthorized: token is missing");
    }

    let decoded: string | jwt.JwtPayload;
    try {
      decoded = jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
    } catch {
      throw new AppError(401, "Unauthorized: invalid or expired token");
    }


    if (
      typeof decoded === "string" ||
      typeof decoded.id !== "number" ||
      !ROLES.includes(decoded.role)
    ) {
      throw new AppError(401, "Unauthorized: invalid token payload");
    }



    if (roles.length && !roles.includes(decoded.role)) {
      throw new AppError(403, "Forbidden: you do not have permission to perform this action");
    }

    
    req.user = { id: decoded.id, role: decoded.role };
    next();
  };
};

export default auth;