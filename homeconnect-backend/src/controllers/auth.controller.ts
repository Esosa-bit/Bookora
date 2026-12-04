import type { Request, RequestHandler, Response } from 'express';
import * as authService from '../services/auth.service';
import type { AuthSession, RequestMeta } from '../services/auth.service';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/AppError';
import { REFRESH_COOKIE, clearRefreshCookie, setRefreshCookie } from '../utils/cookies';
import { csrfTokenFor } from '../utils/crypto';

const metaOf = (req: Request): RequestMeta => ({
  userAgent: req.get('user-agent')?.slice(0, 255),
  ip: req.ip,
});

const refreshCookieOf = (req: Request): string | undefined => {
  const value: unknown = req.cookies?.[REFRESH_COOKIE];
  return typeof value === 'string' && value ? value : undefined;
};

function respondWithSession(res: Response, session: AuthSession, status = 200): Response {
  setRefreshCookie(res, session.refreshToken); // refresh token only ever travels in the HTTP-only cookie
  return sendSuccess(
    res,
    { user: session.user, accessToken: session.accessToken, csrfToken: session.csrfToken },
    { status },
  );
}

export const register: RequestHandler = async (req, res) => {
  respondWithSession(res, await authService.register(req.body, metaOf(req)), 201);
};

export const login: RequestHandler = async (req, res) => {
  respondWithSession(res, await authService.login(req.body, metaOf(req)));
};

export const csrf: RequestHandler = (req, res) => {
  const token = refreshCookieOf(req);
  if (!token) throw AppError.unauthorized('No active session');
  sendSuccess(res, { csrfToken: csrfTokenFor(token) });
};

export const refresh: RequestHandler = async (req, res) => {
  const token = refreshCookieOf(req);
  if (!token) throw AppError.unauthorized('No active session');
  try {
    respondWithSession(res, await authService.refresh(token, metaOf(req)));
  } catch (error) {
    clearRefreshCookie(res);
    throw error;
  }
};

export const logout: RequestHandler = async (req, res) => {
  await authService.logout(refreshCookieOf(req));
  clearRefreshCookie(res);
  sendSuccess(res, { message: 'Logged out' });
};

export const me: RequestHandler = async (req, res) => {
  if (!req.user) throw AppError.unauthorized();
  sendSuccess(res, { user: await authService.getMe(req.user.id) });
};

export const verifyEmail: RequestHandler = async (req, res) => {
  await authService.verifyEmail(req.body.token);
  sendSuccess(res, { message: 'Email verified' });
};

export const resendVerification: RequestHandler = async (req, res) => {
  if (!req.user) throw AppError.unauthorized();
  await authService.resendVerification(req.user.id);
  sendSuccess(res, { message: 'Verification email sent' });
};

export const forgotPassword: RequestHandler = async (req, res) => {
  await authService.forgotPassword(req.body.email);
  sendSuccess(res, { message: 'If an account exists for that email, a reset link has been sent.' });
};

export const resetPassword: RequestHandler = async (req, res) => {
  await authService.resetPassword(req.body.token, req.body.password);
  sendSuccess(res, { message: 'Password updated. You can now log in.' });
};