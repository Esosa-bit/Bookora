import { logger } from '../config/logger';
import { withTransaction } from '../database/pool';
import * as commissions from '../database/repositories/commission.repository';
import * as payments from '../database/repositories/payment.repository';
import { AppError } from '../utils/AppError';
import type { CommissionInput, RefundInput } from '../validators/adminPayment.validators';
import { logActivity } from './activity.service';

export const listPayments = (status: payments.PaymentStatus | null) => payments.listForAdmin(status);

export async function getCommission() {
  return { currentRateBps: await commissions.getCurrentRateBps(), history: await commissions.listHistory() };
}

/** The new rate applies to payments started from now on. Existing payments keep the rate they were made with. */
export async function setCommission(adminId: string, input: CommissionInput) {
  await commissions.insertRate(input.rateBps, adminId, input.note ? input.note : null);
  logger.info({ adminId, rateBps: input.rateBps }, 'Commission rate changed');
  await logActivity({ actorId: adminId, actorRole: 'admin', action: 'commission.changed', entityType: 'commission', details: { rateBps: input.rateBps } });
  
  return getCommission();

}

/**
 * Records a refund the admin already made in the Paystack dashboard.
 * (Starting refunds from inside the app comes with disputes in Phase 8.)
 */
export async function recordRefund(adminId: string, paymentId: string, input: RefundInput): Promise<void> {
  const preview = await payments.findById(paymentId);
  if (!preview) throw AppError.notFound('Payment not found');

  await withTransaction(async (tx) => {
    const payment = await payments.lockByReference(preview.reference, tx);
    if (!payment) throw AppError.notFound('Payment not found');
    if (payment.status !== 'success') throw AppError.badRequest('Only a successful payment can be refunded');

    const alreadyRefunded = await payments.sumRefunds(payment.id, tx);
    if (alreadyRefunded + input.amountKobo > payment.amountKobo) {
      throw AppError.badRequest('Refunds cannot add up to more than the payment');
    }
    await payments.insertRefund(
      {
        paymentId: payment.id,
        amountKobo: input.amountKobo,
        reason: input.reason,
        referenceNote: input.referenceNote ? input.referenceNote : null,
        recordedBy: adminId,
      },
      tx,
    );
  });
  logger.info({ adminId, paymentId, amountKobo: input.amountKobo }, 'Refund recorded');
    await logActivity({ actorId: adminId, actorRole: 'admin', action: 'refund.recorded', entityType: 'payment', entityId: paymentId, details: { amountKobo: input.amountKobo } });
}