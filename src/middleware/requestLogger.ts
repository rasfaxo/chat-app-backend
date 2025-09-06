import type { Request, Response, NextFunction } from "express";
import { logger } from "../utils/logger";
import { randomUUID } from "crypto";

// Lightweight structured HTTP request logger.
export function requestLogger(req: Request, res: Response, next: NextFunction) {
  // Attach / propagate request id
  const incomingId = (req.headers["x-request-id"] as string) || undefined;
  const requestId = incomingId || randomUUID();
  (req as any).requestId = requestId;
  res.setHeader("x-request-id", requestId);
  const start = process.hrtime.bigint();
  const { method, originalUrl } = req;
  // Optionally capture user id if auth already ran (may be undefined early)
  const userId = (req as any).user?.userId;
  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    logger.info("http_request", {
      method,
      url: originalUrl,
      status: res.statusCode,
      durationMs: +durationMs.toFixed(2),
      userId,
      contentLength: res.getHeader("content-length") || 0,
      requestId,
    });
  });
  next();
}
