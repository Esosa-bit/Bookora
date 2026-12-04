import type { RequestHandler } from 'express';
import { handlePaystackEvent } from '../services/webhook.service';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/AppError';
import { verifyPaystackSignature } from '../utils/paystackSignature';

/** Mounted with express.raw(), because the signature is over the exact bytes Paystack sent. */
export const paystackWebhook: RequestHandler = async (req, res) => {
  const raw: unknown = req.body;
  if (!Buffer.isBuffer(raw)) throw AppError.badRequest('Invalid webhook body');

  if (!verifyPaystackSignature(raw, req.get('x-paystack-signature'))) {
    throw new AppError(401, 'INVALID_SIGNATURE', 'Invalid signature');
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw.toString('utf8'));
  } catch {
    throw AppError.badRequest('Invalid JSON');
  }

  const outcome = await handlePaystackEvent(payload, raw);
  sendSuccess(res, { received: true, outcome });
};