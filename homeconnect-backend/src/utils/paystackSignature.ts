import crypto from 'node:crypto';
import { env } from '../config/env';
import { safeEqual } from './crypto';

export function signPaystackBody(rawBody: Buffer, secret: string): string {
  return crypto.createHmac('sha512', secret).update(rawBody).digest('hex');
}

export function verifyPaystackSignature(rawBody: Buffer, signature: string | undefined): boolean {
  const secret = env.PAYSTACK_SECRET_KEY;
  if (!secret || !signature) return false;
  return safeEqual(signPaystackBody(rawBody, secret), signature.toLowerCase());
}