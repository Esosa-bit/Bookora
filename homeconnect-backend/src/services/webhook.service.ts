import crypto from 'node:crypto';
import { z } from 'zod';
import * as payments from '../database/repositories/payment.repository';
import { AppError } from '../utils/AppError';
import { verifyAndApply } from './payment.service';
import { applyRefundEvent } from './refund.service';

const payloadSchema = z
  .object({
    event: z.string().min(1).max(100),
    data: z.object({ id: z.union([z.number(), z.string()]).optional(), reference: z.string().optional() }).passthrough(),
  })
  .passthrough();

/**
 * Called only AFTER the signature has been checked. A webhook is just a nudge:
 * we always ask Paystack directly before believing it.
 */
export async function handlePaystackEvent(payload: unknown, rawBody: Buffer): Promise<'processed' | 'ignored' | 'duplicate'> {
  const parsed = payloadSchema.safeParse(payload);
  if (!parsed.success) throw AppError.badRequest('Unrecognised webhook payload');

  const { event, data } = parsed.data;
  const reference = data.reference ?? null;
  const dedupeKey = `${event}:${data.id ?? reference ?? crypto.createHash('sha256').update(rawBody).digest('hex')}`;

  const record = await payments.recordWebhook(dedupeKey, event, reference);
  if (!record.isNew && (record.status === 'processed' || record.status === 'ignored')) return 'duplicate';
  

  try {
        // Refund updates from Paystack (pending, processed, failed).
    if (event.startsWith('refund.')) {
      await applyRefundEvent(event, data);
      await payments.finishWebhook(dedupeKey, 'processed', null);
      return 'processed';
    }
    // Only successful charges matter. Anything else, or a reference that is not ours, is ignored.
    if (event !== 'charge.success' || !reference || !(await payments.findByReference(reference))) {
      await payments.finishWebhook(dedupeKey, 'ignored', null);
      return 'ignored';
    }
    await verifyAndApply(reference);
    await payments.finishWebhook(dedupeKey, 'processed', null);
    return 'processed';
  } catch (error) {
    await payments.finishWebhook(dedupeKey, 'failed', error instanceof Error ? error.message.slice(0, 300) : 'unknown error');
    throw error; // a non-2xx answer makes Paystack retry later
  }
}