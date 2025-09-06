import type { Request, Response, NextFunction, RequestHandler } from "express";
import { ZodSchema } from "zod";
import { ApiError } from "./errorHandler";

interface ValidateOptions {
  body?: ZodSchema<any>;
  query?: ZodSchema<any>;
  params?: ZodSchema<any>;
}

export const validate = (opts: ValidateOptions): RequestHandler => {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (opts.body) {
        const parsed = opts.body.parse(req.body);
        (req as any).validatedBody = parsed;
      }
      if (opts.query) {
        const parsed = opts.query.parse(req.query);
        (req as any).validatedQuery = parsed;
      }
      if (opts.params) {
        const parsed = opts.params.parse(req.params);
        (req as any).validatedParams = parsed;
      }
      next();
    } catch (e: any) {
      next(new ApiError(e.errors?.[0]?.message || "Validation error", 400));
    }
  };
};
