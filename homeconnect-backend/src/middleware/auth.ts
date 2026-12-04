import type { RequestHandler } from 'express';
import type { Role } from '../types/auth';
import { AppError } from '../utils/AppError';
import { REFRESH_COOKIE } from '../utils/cookies';
import { csrfTokenFor, safeEqual } from '../utils/crypto';
import { verifyAccessToken } from '../utils/jwt';

/** Requires a valid `Authorization: Bearer <accessToken>` header. */
export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.get('authorization');
  if (!header?.startsWith('Bearer ')) throw AppError.unauthorized();
  req.user = verifyAccessToken(header.slice(7));
  next();
};

/** Use after `authenticate`: authorize('admin') or authorize('customer', 'business'). */
export const authorize =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) throw AppError.unauthorized();
    if (!roles.includes(req.user.role)) throw AppError.forbidden();
    next();
  };

/**
 * CSRF protection for the cookie-based endpoints (refresh, logout).
 * The expected token is derived from the refresh cookie, so another website cannot forge it.
 */
export const requireCsrf: RequestHandler = (req, _res, next) => {
  const refreshToken: unknown = req.cookies?.[REFRESH_COOKIE];
  if (typeof refreshToken !== 'string' || !refreshToken) {
    next(); // no cookie means nothing to protect; the handler deals with it
    return;
  }
  const header = req.get('x-csrf-token');
  if (!header || !safeEqual(header, csrfTokenFor(refreshToken))) {
    throw new AppError(403, 'CSRF_INVALID', 'Invalid security token. Please refresh the page.');
  }
  next();
};