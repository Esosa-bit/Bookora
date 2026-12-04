import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { isRole, type AuthUser, type Role } from '../types/auth';
import { AppError } from './AppError';

const ISSUER = 'bookora';

export function signAccessToken(userId: string, role: Role): string {
  return jwt.sign({ role }, env.JWT_ACCESS_SECRET, {
    subject: userId,
    issuer: ISSUER,
    algorithm: 'HS256',
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
  });
}

export function verifyAccessToken(token: string): AuthUser {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
      issuer: ISSUER,
    });
    if (typeof decoded === 'string' || typeof decoded.sub !== 'string' || !isRole(decoded.role)) {
      throw new Error('Invalid token payload');
    }
    return { id: decoded.sub, role: decoded.role };
  } catch {
    throw new AppError(401, 'TOKEN_INVALID', 'Your session has expired. Please log in again.');
  }
}