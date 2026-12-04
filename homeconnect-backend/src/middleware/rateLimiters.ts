import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { sendError } from '../utils/apiResponse';


function createLimiter(windowMs: number, limit: number, message: string) {
  return rateLimit({
    windowMs,
    limit: env.isTest ? 10_000 : limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      sendError(res, 429, 'RATE_LIMITED', message);
    },
  });
}

export const apiLimiter = createLimiter(
  15 * 60 * 1000,
  300,
  'Too many requests. Please try again shortly.',
);

export const authLimiter = createLimiter(
  15 * 60 * 1000,
  20,
  'Too many attempts. Please wait a few minutes and try again.',
);
/** Creating requests and quotations. */
export const createContentLimiter = createLimiter(
  60 * 60 * 1000,
  30,
  'You are doing that too quickly. Please try again later.',
);

/** Any upload (request media, logos, verification documents). */
export const uploadLimiter = createLimiter(
  60 * 60 * 1000,
  60,
  'Too many uploads. Please try again later.',
);
/** Starting or checking a payment. */
export const paymentLimiter = createLimiter(
  15 * 60 * 1000,
  30,
  'Too many payment attempts. Please wait a few minutes and try again.',
);

/** Paystack may send bursts of webhooks, so this is generous. */
export const webhookLimiter = createLimiter(15 * 60 * 1000, 600, 'Too many webhook calls.');
/** Sending chat messages. */
export const messageLimiter = createLimiter(
  15 * 60 * 1000,
  100,
  'You are sending messages too quickly. Please wait a moment.',
);
/** The public contact form. Visitors are not logged in, so this is strict. */
export const contactLimiter = createLimiter(60 * 60 * 1000, 5, 'Too many messages from this connection. Please try again later.');