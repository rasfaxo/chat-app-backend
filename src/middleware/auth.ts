import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { ApiError } from "./errorHandler";
import { ENV } from "../config/env";

export interface AuthenticatedRequest extends Request {
  user?: { userId: string; email: string };
}

export const authenticate = (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer "))
    return next(new ApiError("Unauthorized", 401));
  const token = header.split(" ")[1];
  try {
    const payload = jwt.verify(token, ENV.JWT_ACCESS_SECRET) as {
      userId: string;
      email: string;
    };
    req.user = payload;
    next();
  } catch {
    next(new ApiError("Invalid or expired token", 401));
  }
};
