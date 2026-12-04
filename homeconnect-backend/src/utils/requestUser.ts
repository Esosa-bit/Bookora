import type { Request } from 'express';
import { AppError } from './AppError';

/** The id of the logged-in user. Only call this on routes behind `authenticate`. */
export function requireUserId(req: Request): string {
  if (!req.user) throw AppError.unauthorized();
  return req.user.id;
}