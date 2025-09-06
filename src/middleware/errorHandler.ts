import type { NextFunction, Request, Response } from "express";
import { logger } from "../utils/logger";

export class ApiError extends Error {
  statusCode: number;
  code?: string;
  constructor(message: string, statusCode = 500, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const asyncHandler =
  <T extends (...args: any[]) => Promise<any>>(fn: T) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export const notFoundHandler = (req: Request, res: Response) => {
  const requestId = (req as any).requestId;
  res.status(404).json({
    status: "error",
    message: "Route not found",
    code: "NOT_FOUND",
    requestId,
  });
};

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  const status = err instanceof ApiError ? err.statusCode : 500;
  const requestId = (req as any).requestId;
  const message = err.message || "Internal Server Error";
  const is4xx = status >= 400 && status < 500;
  if (!is4xx) {
    logger.error("internal_error", {
      message: err.message,
      stack: err.stack,
      status,
      requestId,
    });
  } else {
    logger.warn("client_error", { message: err.message, status, requestId });
  }
  res.status(status).json({
    status: "error",
    message,
    code: err.code || undefined,
    requestId,
  });
};
