import crypto from 'node:crypto';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { withTransaction, type Db } from '../database/pool';
import * as bookings from '../database/repositories/booking.repository';
import * as businesses from '../database/repositories/business.repository';
import * as commissions from '../database/repositories/commission.repository';
import * as payments from '../database/repositories/payment.repository';
import * as payouts from '../database/repositories/payout.repository';
import * as users from '../database/repositories/user.repository';
import { paymentReceiptEmail } from '../templates/emailTemplates';
import { AppError } from '../utils/AppError';
import { commissionForPayment } from '../utils/commission';
import { formatNaira } from '../utils/money';
import { paymentOptions, resolvePaymentAmount } from '../utils/paymentOptions';
import type { InitializePaymentInput } from '../validators/payment.validators';
import { sendEmail } from './email.service';
import * as paystack from './paystack.service';
import { onPaymentApplied } from './events.service';

async function requireOwnBooking(customerId: string, bookingId: string) {
  const booking = await bookings.findById(bookingId);
  if (!booking || booking.customerId !== customerId) throw AppError.notFound('Booking not found');
  return booking;
}

// ---------- What can the customer pay? ----------

export async function getBookingPayments(customerId: string, bookingId: string) {
  const booking = await requireOwnBooking(customerId, bookingId);
  const options = paymentOptions(booking.agreedTotalKobo, booking.paidKobo);

  let blockedReason: string | null = null;
  if (booking.status === 'cancelled') blockedReason = 'This booking was cancelled.';
  else if (options.kinds.length > 0 && !booking.businessCanReceivePayments) {
    blockedReason = 'This business has not finished setting up payouts, so online payment is not available yet. Please contact them.';
  } else if (options.kinds.length > 0 && !paystack.paymentsConfigured()) {
    blockedReason = 'Online payments are not available right now.';
  }

  return {
    totalKobo: booking.agreedTotalKobo,
    paidKobo: booking.paidKobo,
    remainingKobo: options.remainingKobo,
    options: { kinds: options.kinds, deposit: options.deposit },
    blockedReason,
    payments: await payments.listForBooking(customerId, bookingId),
  };
}

// ---------- Starting a payment (backend only) ----------

export async function initializePayment(customerId: string, bookingId: string, input: InitializePaymentInput) {
  if (!paystack.paymentsConfigured()) {
    throw new AppError(503, 'PAYMENTS_NOT_CONFIGURED', 'Online payments are not available right now.');
  }

  const booking = await requireOwnBooking(customerId, bookingId);
  if (booking.status === 'cancelled') throw AppError.conflict('This booking was cancelled');

  const payout = await payouts.getPayout(booking.businessId);
  if (!payout?.subaccountCode) {
    throw AppError.conflict('This business has not finished setting up payouts yet. Please contact them.');
  }

  const customer = await users.findUserById(customerId);
  if (!customer) throw AppError.unauthorized();

  if (await payments.hasRecentPending(bookingId)) {
    throw AppError.conflict('You already have a payment in progress for this booking. Finish it, or try again in 15 minutes.');
  }

  // The amount is decided HERE. For a full or balance payment the browser's number is ignored.
  const amountKobo = resolvePaymentAmount(input.kind, input.amountKobo ?? null, booking.agreedTotalKobo, booking.paidKobo);
  const rateBps = await commissions.getCurrentRateBps();
  const commissionKobo = commissionForPayment(rateBps, booking.paidKobo, amountKobo);
  const reference = `HC-${crypto.randomBytes(12).toString('hex')}`;

  const paymentId = await payments.insertPayment({
    bookingId,
    customerId,
    businessId: booking.businessId,
    kind: input.kind,
    amountKobo,
    reference,
    commissionBps: rateBps,
    commissionKobo,
  });

  try {
    const checkout = await paystack.initializeTransaction({
      email: customer.email,
      amountKobo,
      reference,
      callbackUrl: `${env.FRONTEND_URL}/payment/callback`,
      subaccountCode: payout.subaccountCode,
      commissionKobo,
      metadata: { bookingId, paymentId, kind: input.kind },
    });
    await payments.setAccessCode(paymentId, checkout.accessCode);
    return { authorizationUrl: checkout.authorizationUrl, reference };
  } catch (error) {
    await payments.markFailed(paymentId, 'failed', 'Checkout could not be started', false, null);
    throw error;
  }
}

// ---------- Confirming a payment (Paystack is the only source of truth) ----------

export type ApplyResult =
  | 'applied'
  | 'flagged'
  | 'already_processed'
  | 'unknown_reference'
  | 'not_paid_yet'
  | 'recorded_failure';

/**
 * Applies what Paystack says about a transaction. Safe to call any number of times and from
 * two places at once: it locks the payment and the booking, and a payment that is already
 * successful is left alone. Exported so it can be tested inside a rolled-back transaction.
 */
export async function applyVerifiedInTx(
  tx: Db,
  t: paystack.PaystackTransaction,
): Promise<{ result: ApplyResult; paymentId: string | null }> {
  const payment = await payments.lockByReference(t.reference, tx);
  if (!payment) return { result: 'unknown_reference', paymentId: null };
  if (payment.status === 'success') return { result: 'already_processed', paymentId: payment.id };

  if (t.status !== 'success') {
    if (t.status === 'failed' || t.status === 'reversed') {
      await payments.markFailed(payment.id, 'failed', t.gatewayResponse, false, null, tx);
      return { result: 'recorded_failure', paymentId: payment.id };
    }
    if (t.status === 'abandoned') {
      await payments.markFailed(payment.id, 'abandoned', t.gatewayResponse, false, null, tx);
      return { result: 'recorded_failure', paymentId: payment.id };
    }
    return { result: 'not_paid_yet', paymentId: payment.id }; // still in progress
  }

  // Money moved, but is it the money we asked for?
  if (t.amount !== payment.amountKobo || t.currency !== 'NGN') {
    await payments.markFailed(
      payment.id,
      'failed',
      t.gatewayResponse,
      true,
      `Amount or currency mismatch: expected ${payment.amountKobo} NGN, Paystack reported ${t.amount} ${t.currency}`,
      tx,
    );
    return { result: 'flagged', paymentId: payment.id };
  }

  // Serialise payments on this booking, then check the total.
  const booking = await payments.lockBooking(payment.bookingId, tx);
  const paidBefore = await payments.sumSuccess(payment.bookingId, tx, payment.id);
  const overpaid = booking !== null && paidBefore + payment.amountKobo > booking.agreedTotalKobo;

  await payments.markSuccess(
    payment.id,
    {
      transactionId: String(t.id),
      channel: t.channel,
      gatewayResponse: t.gatewayResponse,
      paidAt: t.paidAt,
      needsReview: overpaid,
      reviewNote: overpaid ? 'Payment exceeds the booking total (possible duplicate payment)' : null,
    },
    tx,
  );
  return { result: overpaid ? 'flagged' : 'applied', paymentId: payment.id };
}

/** Asks Paystack, then applies the answer. Used by both the return page and the webhook. */
export async function verifyAndApply(reference: string) {
  const transaction = await paystack.verifyTransaction(reference);
  const outcome = await withTransaction((tx) => applyVerifiedInTx(tx, transaction));
  if ((outcome.result === 'applied' || outcome.result === 'flagged') && outcome.paymentId) {
    void sendReceiptEmail(outcome.paymentId); // after the commit, and never allowed to fail the request
        void onPaymentApplied(outcome.paymentId);
  }

  return outcome;
}

export async function verifyForCustomer(customerId: string, reference: string) {
  const payment = await payments.findCustomerPayment(customerId, reference);
  if (!payment) throw AppError.notFound('Payment not found');
  if (payment.status !== 'success') await verifyAndApply(reference);

  const fresh = await payments.findCustomerPayment(customerId, reference);
  if (!fresh) throw AppError.notFound('Payment not found');
  return fresh;
}

// ---------- Receipts and lists ----------

export async function getReceipt(customerId: string, paymentId: string) {
  const receipt = await payments.getReceipt(customerId, paymentId);
  if (!receipt) throw AppError.notFound('Receipt not found');
  return receipt;
}

export const listForCustomer = (customerId: string) => payments.listForCustomer(customerId);

async function sendReceiptEmail(paymentId: string): Promise<void> {
  try {
    const payment = await payments.findById(paymentId);
    if (!payment) return;
    const receipt = await payments.getReceipt(payment.customerId, paymentId);
    if (!receipt) return; // only successful payments have receipts
    const email = paymentReceiptEmail(
      receipt.customerName,
      {
        businessName: receipt.businessName,
        bookingTitle: receipt.bookingTitle,
        amount: formatNaira(receipt.amountKobo),
        reference: receipt.reference,
        paidToDate: formatNaira(receipt.paidToDateKobo),
        total: formatNaira(receipt.agreedTotalKobo),
      },
      `${env.FRONTEND_URL}/customer/payments/${paymentId}/receipt`,
    );
    await sendEmail({ to: receipt.customerEmail, ...email });
  } catch (error) {
    logger.error({ err: error, paymentId }, 'Could not send the payment receipt email');
  }
}

// ---------- Business earnings ----------

export async function getEarnings(userId: string) {
  const business = await businesses.findByUserId(userId);
  if (!business) throw AppError.notFound('Business profile not found');
  const [summary, list, rateBps, payout] = await Promise.all([
    payments.earningsSummary(business.id),
    payments.listForBusiness(business.id),
    commissions.getCurrentRateBps(),
    payouts.getPayout(business.id),
  ]);
  return { summary, payments: list, currentRateBps: rateBps, payoutReady: Boolean(payout?.subaccountCode) };
}