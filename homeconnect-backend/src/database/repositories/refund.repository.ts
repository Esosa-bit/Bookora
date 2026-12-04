import { db, type Db } from '../pool';

export interface RefundDto {
  id: string;
  paymentId: string;
  amountKobo: number;
  status: 'recorded' | 'pending' | 'processed' | 'failed';
  source: 'manual' | 'paystack';
  reason: string;
  referenceNote: string | null;
  createdAt: Date;
}

export async function listForPayment(paymentId: string, d: Db = db): Promise<RefundDto[]> {
  const result = await d.query<RefundDto>(
    `SELECT id, payment_id AS "paymentId", amount_kobo::float8 AS "amountKobo", status, source, reason,
            reference_note AS "referenceNote", created_at AS "createdAt"
     FROM refunds WHERE payment_id = $1 ORDER BY created_at DESC`,
    [paymentId],
  );
  return result.rows;
}

/** Saved BEFORE Paystack is called, so the amount is reserved and cannot be refunded twice. */
export async function insertPending(
  r: { paymentId: string; amountKobo: number; reason: string; disputeId: string | null; recordedBy: string },
  d: Db = db,
): Promise<string> {
  const result = await d.query<{ id: string }>(
    `INSERT INTO refunds (payment_id, amount_kobo, reason, recorded_by, dispute_id, source, status)
     VALUES ($1, $2, $3, $4, $5, 'paystack', 'pending') RETURNING id`,
    [r.paymentId, r.amountKobo, r.reason, r.recordedBy, r.disputeId],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Refund insert returned no row');
  return row.id;
}

export async function markStarted(id: string, providerId: string | null, status: 'pending' | 'processed' | 'failed', d: Db = db): Promise<void> {
  await d.query('UPDATE refunds SET paystack_refund_id = $2, status = $3, updated_at = NOW() WHERE id = $1', [id, providerId, status]);
}

export async function markFailed(id: string, d: Db = db): Promise<void> {
  await d.query(`UPDATE refunds SET status = 'failed', updated_at = NOW() WHERE id = $1`, [id]);
}

/** Applies a refund webhook. Matches by Paystack's refund id, or by the original transaction reference. */
export async function updateFromWebhook(
  providerId: string | null,
  transactionReference: string | null,
  status: 'pending' | 'processed' | 'failed',
  d: Db = db,
): Promise<number> {
  const result = await d.query(
    `UPDATE refunds r
     SET status = $3, paystack_refund_id = COALESCE(r.paystack_refund_id, $1::text), updated_at = NOW()
     WHERE r.source = 'paystack' AND r.status = 'pending'
       AND (
         ($1::text IS NOT NULL AND r.paystack_refund_id = $1::text)
         OR ($2::text IS NOT NULL AND r.paystack_refund_id IS NULL
             AND r.payment_id = (SELECT id FROM payments WHERE reference = $2::text))
       )`,
    [providerId, transactionReference, status],
  );
  return result.rowCount ?? 0;
}