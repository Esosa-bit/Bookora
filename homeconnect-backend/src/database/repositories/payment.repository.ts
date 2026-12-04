import { db, type Db } from '../pool';
import type { PaymentKind } from '../../utils/paymentOptions';

export type PaymentStatus = 'pending' | 'success' | 'failed' | 'abandoned';

export interface PaymentRow {
  id: string;
  bookingId: string;
  customerId: string;
  businessId: string;
  kind: PaymentKind;
  amountKobo: number;
  status: PaymentStatus;
  reference: string;
  commissionBps: number;
  commissionKobo: number;
  businessAmountKobo: number;
  needsReview: boolean;
}

/** What a customer may see about their own payments. No commission details. */
export interface CustomerPaymentDto {
  id: string;
  reference: string;
  bookingId: string;
  bookingTitle: string;
  kind: PaymentKind;
  status: PaymentStatus;
  amountKobo: number;
  channel: string | null;
  paidAt: Date | null;
  createdAt: Date;
}

export interface BusinessPaymentDto {
  id: string;
  bookingId: string;
  bookingTitle: string;
  customerName: string;
  kind: PaymentKind;
  status: PaymentStatus;
  amountKobo: number;
  commissionBps: number;
  commissionKobo: number;
  businessAmountKobo: number;
  refundedKobo: number;
  paidAt: Date | null;
  createdAt: Date;
}

export interface AdminPaymentDto extends BusinessPaymentDto {
  reference: string;
  businessName: string;
  customerEmail: string;
  needsReview: boolean;
  reviewNote: string | null;
  isDemo: boolean;
}

export interface ReceiptDto {
  id: string;
  reference: string;
  kind: PaymentKind;
  amountKobo: number;
  channel: string | null;
  paidAt: Date;
  bookingTitle: string;
  serviceName: string;
  businessName: string;
  customerName: string;
  customerEmail: string;
  agreedTotalKobo: number;
  paidToDateKobo: number;
}

export interface EarningsSummary {
  totalPaidKobo: number;
  commissionKobo: number;
  businessShareKobo: number;
  refundedKobo: number;
  netKobo: number;
  awaitingKobo: number;
  successfulPayments: number;
}

const ROW_COLUMNS = `id, booking_id AS "bookingId", customer_id AS "customerId", business_id AS "businessId", kind,
  amount_kobo::float8 AS "amountKobo", status, reference, commission_bps AS "commissionBps",
  commission_kobo::float8 AS "commissionKobo", business_amount_kobo::float8 AS "businessAmountKobo",
  needs_review AS "needsReview"`;

// ---------- Writing ----------

export async function insertPayment(
  p: {
    bookingId: string;
    customerId: string;
    businessId: string;
    kind: PaymentKind;
    amountKobo: number;
    reference: string;
    commissionBps: number;
    commissionKobo: number;
  },
  d: Db = db,
): Promise<string> {
  const result = await d.query<{ id: string }>(
    `INSERT INTO payments (booking_id, customer_id, business_id, kind, amount_kobo, reference,
                           commission_bps, commission_kobo, business_amount_kobo)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $5 - $8)
     RETURNING id`,
    [p.bookingId, p.customerId, p.businessId, p.kind, p.amountKobo, p.reference, p.commissionBps, p.commissionKobo],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Payment insert returned no row');
  return row.id;
}

export async function setAccessCode(id: string, accessCode: string, d: Db = db): Promise<void> {
  await d.query('UPDATE payments SET access_code = $2, updated_at = NOW() WHERE id = $1', [id, accessCode]);
}

export async function markSuccess(
  id: string,
  s: { transactionId: string; channel: string | null; gatewayResponse: string | null; paidAt: string | null; needsReview: boolean; reviewNote: string | null },
  d: Db = db,
): Promise<void> {
  await d.query(
    `UPDATE payments
     SET status = 'success', paystack_transaction_id = $2, channel = $3, gateway_response = $4,
         paid_at = COALESCE($5::timestamptz, NOW()), verified_at = NOW(),
         needs_review = needs_review OR $6, review_note = COALESCE($7, review_note), updated_at = NOW()
     WHERE id = $1`,
    [id, s.transactionId, s.channel, s.gatewayResponse, s.paidAt, s.needsReview, s.reviewNote],
  );
}

export async function markFailed(
  id: string,
  status: 'failed' | 'abandoned',
  gatewayResponse: string | null,
  needsReview: boolean,
  reviewNote: string | null,
  d: Db = db,
): Promise<void> {
  await d.query(
    `UPDATE payments
     SET status = $2, gateway_response = $3, needs_review = needs_review OR $4,
         review_note = COALESCE($5, review_note), updated_at = NOW()
     WHERE id = $1`,
    [id, status, gatewayResponse, needsReview, reviewNote],
  );
}

/** Money was paid, then the booking was cancelled. A human must decide about a refund. */
export async function flagPaidForReview(bookingId: string, note: string, d: Db = db): Promise<void> {
  await d.query(
    `UPDATE payments SET needs_review = TRUE, review_note = $2, updated_at = NOW()
     WHERE booking_id = $1 AND status = 'success'`,
    [bookingId, note],
  );
}

// ---------- Reading ----------

export async function findByReference(reference: string, d: Db = db): Promise<PaymentRow | null> {
  const result = await d.query<PaymentRow>(`SELECT ${ROW_COLUMNS} FROM payments WHERE reference = $1`, [reference]);
  return result.rows[0] ?? null;
}

/** Locks the row. Only call inside a transaction. */
export async function lockByReference(reference: string, d: Db): Promise<PaymentRow | null> {
  const result = await d.query<PaymentRow>(`SELECT ${ROW_COLUMNS} FROM payments WHERE reference = $1 FOR UPDATE`, [reference]);
  return result.rows[0] ?? null;
}

export async function findById(id: string, d: Db = db): Promise<PaymentRow | null> {
  const result = await d.query<PaymentRow>(`SELECT ${ROW_COLUMNS} FROM payments WHERE id = $1`, [id]);
  return result.rows[0] ?? null;
}

/** Locks the booking so two payments can never be applied to it at the same moment. */
export async function lockBooking(bookingId: string, d: Db): Promise<{ id: string; agreedTotalKobo: number } | null> {
  const result = await d.query<{ id: string; agreedTotalKobo: number }>(
    'SELECT id, agreed_total_kobo::float8 AS "agreedTotalKobo" FROM bookings WHERE id = $1 FOR UPDATE',
    [bookingId],
  );
  return result.rows[0] ?? null;
}

export async function sumSuccess(bookingId: string, d: Db = db, excludePaymentId: string | null = null): Promise<number> {
  const result = await d.query<{ total: number }>(
    `SELECT COALESCE(SUM(amount_kobo), 0)::float8 AS total FROM payments
     WHERE booking_id = $1 AND status = 'success' AND ($2::uuid IS NULL OR id <> $2::uuid)`,
    [bookingId, excludePaymentId],
  );
  return result.rows[0]?.total ?? 0;
}

/** A payment started in the last 15 minutes that has not finished. */
export async function hasRecentPending(bookingId: string, d: Db = db): Promise<boolean> {
  const result = await d.query(
    `SELECT 1 FROM payments WHERE booking_id = $1 AND status = 'pending' AND created_at > NOW() - INTERVAL '15 minutes'`,
    [bookingId],
  );
  return result.rows.length > 0;
}

const CUSTOMER_SELECT = `
  SELECT p.id, p.reference, p.booking_id AS "bookingId", r.title AS "bookingTitle", p.kind, p.status,
         p.amount_kobo::float8 AS "amountKobo", p.channel, p.paid_at AS "paidAt", p.created_at AS "createdAt"
  FROM payments p
  JOIN bookings bk ON bk.id = p.booking_id
  JOIN service_requests r ON r.id = bk.request_id`;

export async function listForBooking(customerId: string, bookingId: string, d: Db = db): Promise<CustomerPaymentDto[]> {
  const result = await d.query<CustomerPaymentDto>(
    `${CUSTOMER_SELECT} WHERE p.customer_id = $1 AND p.booking_id = $2 ORDER BY p.created_at DESC`,
    [customerId, bookingId],
  );
  return result.rows;
}

export async function listForCustomer(customerId: string, d: Db = db): Promise<CustomerPaymentDto[]> {
  const result = await d.query<CustomerPaymentDto>(`${CUSTOMER_SELECT} WHERE p.customer_id = $1 ORDER BY p.created_at DESC`, [customerId]);
  return result.rows;
}

export async function findCustomerPayment(customerId: string, reference: string, d: Db = db): Promise<CustomerPaymentDto | null> {
  const result = await d.query<CustomerPaymentDto>(`${CUSTOMER_SELECT} WHERE p.customer_id = $1 AND p.reference = $2`, [customerId, reference]);
  return result.rows[0] ?? null;
}

/** A receipt exists only for a successful payment, and only its customer can load it. */
export async function getReceipt(customerId: string, paymentId: string, d: Db = db): Promise<ReceiptDto | null> {
  const result = await d.query<ReceiptDto>(
    `SELECT p.id, p.reference, p.kind, p.amount_kobo::float8 AS "amountKobo", p.channel, p.paid_at AS "paidAt",
            r.title AS "bookingTitle", s.name AS "serviceName", bz.business_name AS "businessName",
            cu.full_name AS "customerName", cu.email AS "customerEmail",
            bk.agreed_total_kobo::float8 AS "agreedTotalKobo",
            (SELECT COALESCE(SUM(x.amount_kobo), 0)::float8 FROM payments x
              WHERE x.booking_id = p.booking_id AND x.status = 'success' AND x.paid_at <= p.paid_at) AS "paidToDateKobo"
     FROM payments p
     JOIN bookings bk ON bk.id = p.booking_id
     JOIN service_requests r ON r.id = bk.request_id
     JOIN services s ON s.id = r.service_id
     JOIN businesses bz ON bz.id = p.business_id
     JOIN users cu ON cu.id = p.customer_id
     WHERE p.id = $1 AND p.customer_id = $2 AND p.status = 'success'`,
    [paymentId, customerId],
  );
  return result.rows[0] ?? null;
}

const REFUNDED = `(SELECT COALESCE(SUM(f.amount_kobo), 0)::float8 FROM refunds f WHERE f.payment_id = p.id AND f.status <> 'failed')`;

export async function listForBusiness(businessId: string, d: Db = db): Promise<BusinessPaymentDto[]> {
  const result = await d.query<BusinessPaymentDto>(
    `SELECT p.id, p.booking_id AS "bookingId", r.title AS "bookingTitle", cu.full_name AS "customerName",
            p.kind, p.status, p.amount_kobo::float8 AS "amountKobo", p.commission_bps AS "commissionBps",
            p.commission_kobo::float8 AS "commissionKobo", p.business_amount_kobo::float8 AS "businessAmountKobo",
            ${REFUNDED} AS "refundedKobo", p.paid_at AS "paidAt", p.created_at AS "createdAt"
     FROM payments p
     JOIN bookings bk ON bk.id = p.booking_id
     JOIN service_requests r ON r.id = bk.request_id
     JOIN users cu ON cu.id = p.customer_id
     WHERE p.business_id = $1 AND p.status = 'success'
     ORDER BY p.paid_at DESC NULLS LAST`,
    [businessId],
  );
  return result.rows;
}

export async function earningsSummary(businessId: string, d: Db = db): Promise<EarningsSummary> {
  const paid = await d.query<{ totalPaidKobo: number; commissionKobo: number; businessShareKobo: number; successfulPayments: number }>(
    `SELECT COALESCE(SUM(amount_kobo), 0)::float8 AS "totalPaidKobo",
            COALESCE(SUM(commission_kobo), 0)::float8 AS "commissionKobo",
            COALESCE(SUM(business_amount_kobo), 0)::float8 AS "businessShareKobo",
            COUNT(*)::int AS "successfulPayments"
     FROM payments WHERE business_id = $1 AND status = 'success'`,
    [businessId],
  );
  const refunded = await d.query<{ total: number }>(
    `SELECT COALESCE(SUM(f.amount_kobo), 0)::float8 AS total
     FROM refunds f JOIN payments p ON p.id = f.payment_id 
     WHERE p.business_id = $1 AND f.status <> 'failed'`,
    [businessId],
  );
  const awaiting = await d.query<{ total: number }>(
    `SELECT COALESCE(SUM(bk.agreed_total_kobo - COALESCE(pd.paid, 0)), 0)::float8 AS total
     FROM bookings bk
     LEFT JOIN (SELECT booking_id, SUM(amount_kobo) AS paid FROM payments WHERE status = 'success' GROUP BY booking_id) pd
            ON pd.booking_id = bk.id
     WHERE bk.business_id = $1 AND bk.status <> 'cancelled' AND bk.agreed_total_kobo > COALESCE(pd.paid, 0)`,
    [businessId],
  );

  const p = paid.rows[0] ?? { totalPaidKobo: 0, commissionKobo: 0, businessShareKobo: 0, successfulPayments: 0 };
  const refundedKobo = refunded.rows[0]?.total ?? 0;
  return {
    ...p,
    refundedKobo,
    netKobo: p.businessShareKobo - refundedKobo,
    awaitingKobo: awaiting.rows[0]?.total ?? 0,
  };
}

export async function listForAdmin(status: PaymentStatus | null, d: Db = db): Promise<AdminPaymentDto[]> {
  const result = await d.query<AdminPaymentDto>(
    `SELECT p.id, p.reference, p.booking_id AS "bookingId", r.title AS "bookingTitle",
            bz.business_name AS "businessName", cu.full_name AS "customerName", cu.email AS "customerEmail",
            p.kind, p.status, p.amount_kobo::float8 AS "amountKobo", p.commission_bps AS "commissionBps",
            p.commission_kobo::float8 AS "commissionKobo", p.business_amount_kobo::float8 AS "businessAmountKobo",
            ${REFUNDED} AS "refundedKobo", p.needs_review AS "needsReview", p.review_note AS "reviewNote",
            p.is_demo AS "isDemo", p.paid_at AS "paidAt", p.created_at AS "createdAt"
     FROM payments p
     JOIN bookings bk ON bk.id = p.booking_id
     JOIN service_requests r ON r.id = bk.request_id
     JOIN businesses bz ON bz.id = p.business_id
     JOIN users cu ON cu.id = p.customer_id
     WHERE ($1::text IS NULL OR p.status = $1::text)
     ORDER BY p.needs_review DESC, p.created_at DESC
     LIMIT 200`,
    [status],
  );
  return result.rows;
}

// ---------- Webhook bookkeeping ----------

/** Records a webhook once. Returns whether it is new and what state a repeat is in. */
export async function recordWebhook(
  dedupeKey: string,
  event: string,
  reference: string | null,
  d: Db = db,
): Promise<{ isNew: boolean; status: 'received' | 'processed' | 'ignored' | 'failed' }> {
  const inserted = await d.query(
    `INSERT INTO paystack_webhook_events (dedupe_key, event, reference) VALUES ($1, $2, $3)
     ON CONFLICT (dedupe_key) DO NOTHING RETURNING id`,
    [dedupeKey, event, reference],
  );
  if ((inserted.rowCount ?? 0) > 0) return { isNew: true, status: 'received' };

  const existing = await d.query<{ status: 'received' | 'processed' | 'ignored' | 'failed' }>(
    'UPDATE paystack_webhook_events SET attempts = attempts + 1 WHERE dedupe_key = $1 RETURNING status',
    [dedupeKey],
  );
  return { isNew: false, status: existing.rows[0]?.status ?? 'received' };
}

export async function finishWebhook(
  dedupeKey: string,
  status: 'processed' | 'ignored' | 'failed',
  error: string | null,
  d: Db = db,
): Promise<void> {
  await d.query(
    'UPDATE paystack_webhook_events SET status = $2, error = $3, processed_at = NOW() WHERE dedupe_key = $1',
    [dedupeKey, status, error],
  );
}

// ---------- Refund records ----------

export async function sumRefunds(paymentId: string, d: Db = db): Promise<number> {
  const result = await d.query<{ total: number }>(
    `SELECT COALESCE(SUM(amount_kobo), 0)::float8 AS total FROM refunds WHERE payment_id = $1 AND status <> 'failed'`,
    [paymentId],
  );
  return result.rows[0]?.total ?? 0;
}

export async function insertRefund(
  r: { paymentId: string; amountKobo: number; reason: string; referenceNote: string | null; recordedBy: string },
  d: Db = db,
): Promise<void> {
  await d.query(
    'INSERT INTO refunds (payment_id, amount_kobo, reason, reference_note, recorded_by) VALUES ($1, $2, $3, $4, $5)',
    [r.paymentId, r.amountKobo, r.reason, r.referenceNote, r.recordedBy],
  );
}