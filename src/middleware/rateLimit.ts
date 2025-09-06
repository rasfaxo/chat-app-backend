import type { Request, Response, NextFunction } from "express";
import { getRedis } from "../config/redis";

interface RateLimitOptions {
  keyPrefix: string;
  windowMs: number; // milliseconds
  max: number;
}

export function rateLimit(options: RateLimitOptions) {
  const redis = getRedis();
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ip = (
        req.ip ||
        req.headers["x-forwarded-for"] ||
        "unknown"
      ).toString();
      const key = `${options.keyPrefix}:${ip}`;
      const ttlSec = Math.ceil(options.windowMs / 1000);
      const resMulti = await redis
        .multi()
        .incr(key)
        .expire(key, ttlSec, "NX")
        .exec();
      const count = (resMulti?.[0]?.[1] as number) || 0;
      if (count > options.max) {
        return res.status(429).json({ message: "Too many requests" });
      }
      next();
    } catch (e) {
      // Fail open on rate limiter errors
      next();
    }
  };
}
