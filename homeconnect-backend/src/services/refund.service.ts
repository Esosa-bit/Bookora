import { logger } from '../config/logger';
import { withTransaction } from '../database/pool';
import * as payments from '../database/repositories/payment.repository';
import * as refunds from '../database/repositories/refund.repository';
import { AppError } from '../utils/AppError';
import type { InitiateRefundInput } from '../validators/dispute.validators';
import { logActivity } from './activity.service';
import * as paystack from './paystack.service';

export const listForPayment = (paymentId: string) => refunds.listForPayment(paymentId);

/**
 * Starts a refund through Paystack. The amount is RESERVED in the database first (inside a lock),
 * so two admins can never refund the same money twice. Money only moves if Paystack accepts it.
 */
export async function initiate(adminId: string, paymentId: string, input: InitiateRefundInput) {
  const preview = await payments.findById(paymentId);
  if (!preview) throw AppError.notFound('Payment not found');

  const refundId = await withTransaction(async (tx) => {
    const payment = await payments.lockByReference(preview.reference, tx);
    if (!payment || payment.status !== 'success') throw AppError.badRequest('Only a successful payment can be refunded');

    const already = await payments.sumRefunds(payment.id, tx); // pending and processed count, failed do not
    if (already + input.amountKobo > payment.amountKobo) {
      throw AppError.badRequest('Refunds cannot add up to more than the payment');
    }
    return refunds.insertPending(
      { paymentId: payment.id, amountKobo: input.amountKobo, reason: input.reason, disputeId: input.disputeId ?? null, recordedBy: adminId },
      tx,
    );
  });

  try {
    const result = await paystack.createRefund({
      reference: preview.reference,
      amountKobo: input.amountKobo,
      customerNote: input.reason,
      merchantNote: `Bookora refund ${refundId}`,
    });
    await refunds.markStarted(refundId, result.providerId, result.status);
  } catch (error) {
    await refunds.markFailed(refundId); // frees the reserved amount
    throw error;
  }

  await logActivity({
    actorId: adminId,
    actorRole: 'admin',
    action: 'refund.initiated',
    entityType: 'payment',
    entityId: paymentId,
    details: { amountKobo: input.amountKobo, disputeId: input.disputeId ?? null },
  });
  return refunds.listForPayment(paymentId);
}

const text = (value: unknown): string | null => (typeof value === 'string' && value ? value : typeof value === 'number' ? String(value) : null);

/**
 * Applies a Paystack refund webhook (already signature-checked). The payload is read defensively,
 * because the exact fields should be confirmed in Test mode.
 */
export async function applyRefundEvent(event: string, data: Record<string, unknown>): Promise<void> {
  const status = event === 'refund.processed' ? 'processed' : event === 'refund.failed' ? 'failed' : 'pending';
  const transaction = data.transaction;
  const reference =
    text(data.transaction_reference) ??
    (typeof transaction === 'object' && transaction !== null ? text((transaction as Record<string, unknown>).reference) : null);

  const changed = await refunds.updateFromWebhook(text(data.id), reference, status);
  if (changed > 0) {
    await logActivity({ actorId: null, actorRole: 'system', action: `refund.${status}`, entityType: 'payment', entityId: reference ?? undefined });
  } else {
    logger.info({ event }, 'Refund webhook did not match a pending refund');
  }
}