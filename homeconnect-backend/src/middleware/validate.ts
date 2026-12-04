import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

/** Validates and cleans req.body. A failure becomes a 400 VALIDATION_ERROR via the error handler. */
export const validateBody =
  (schema: ZodType): RequestHandler =>
  (req, _res, next) => {
    req.body = schema.parse(req.body);
    next();
  };