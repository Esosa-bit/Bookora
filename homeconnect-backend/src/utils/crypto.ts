import crypto from 'node:crypto';
import { env } from '../config/env';

export const sha256 = (value: string): string =>
  crypto.createHash('sha256').update(value).digest('hex');

/** Random URL-safe token (used for refresh, verification and reset tokens). */
export const generateToken = (): string => crypto.randomBytes(32).toString('base64url');

/** CSRF token tied to one specific refresh token. Useless without that cookie. */
export function csrfTokenFor(refreshToken: string): string {
  return crypto
    .createHmac('sha256', env.JWT_ACCESS_SECRET)
    .update(`csrf:${refreshToken}`)
    .digest('base64url');
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}