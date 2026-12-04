import crypto from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Db } from '../src/database/pool';
import { applyVerifiedInTx } from '../src/services/payment.service';
import type { PaystackTransaction } from '../src/services/paystack.service';

const url = process.env.TEST_DATABASE_URL;
const TOTAL = 8_000_000; // ₦80,000

describe.skipIf(!url || process.env.RUN_DB_INTEGRATION_TESTS !== 'true')('payment application (database)', () => {
  let pool!: Pool;
  let client!: PoolClient;
  let tx: Db;
  let bookingId = '';
  let customerId = '';
  let businessId = '';

  const q = <T extends Record<string, unknown>>(text: string, params: unknown[] = []) => tx.query<T>(text, params);

  async function newPayment(amount: number, commissionBps = 1000) {
    const reference = `HC-test-${crypto.randomBytes(6).toString('hex')}`;
    const commission = Math.round((amount * commissionBps) / 10_000);
    const netAmount = amount - commission;
    await q(
      `INSERT INTO payments (booking_id, customer_id, business_id, kind, amount_kobo, reference, commission_bps, commission_kobo, business_amount_kobo)
       VALUES ($1, $2, $3, 'deposit', $4, $5, $6, $7, $8)`,
      [bookingId, customerId, businessId, amount, reference, commissionBps, commission, netAmount],
    );
    return reference;
  }

  const paystackSays = (reference: string, over: Partial<PaystackTransaction>): PaystackTransaction => ({
    id: Math.floor(Math.random() * 1e9),
    status: 'success',
    reference,
    amount: 2_000_000,
    currency: 'NGN',
    channel: 'card',
    paidAt: '2030-01-01T10:00:00Z',
    gatewayResponse: 'Successful',
    ...over,
  });

  const statusOf = async (reference: string) =>
    (await q<{ status: string; needs_review: boolean }>('SELECT status, needs_review FROM payments WHERE reference = $1', [reference])).rows[0];

  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 1 });
    client = await pool.connect();
    await client.query('BEGIN');
    tx = { query: (text, params = []) => client.query(text, params) };

    const user = async (role: string) =>
      (await q<{ id: string }>(
        `INSERT INTO users (email, password_hash, full_name, phone, role) VALUES ($1, 'x', 'Test User', '08031234567', $2) RETURNING id`,
        [`t-${crypto.randomUUID()}@example.com`, role],
      )).rows[0]?.id as string;
    customerId = await user('customer');
    const businessUser = await user('business');

    const place = (await q<{ s: number; l: number; svc: number }>(
      `SELECT s.id AS s, l.id AS l, (SELECT id FROM services ORDER BY id LIMIT 1) AS svc
       FROM states s JOIN lgas l ON l.state_id = s.id WHERE s.code = 'LA' AND l.name = 'Ikeja'`,
    )).rows[0];
    if (!place) throw new Error('Run npm run seed:locations first');

    businessId = (await q<{ id: string }>(
      `INSERT INTO businesses (user_id, business_name, business_type, contact_phone, state_id, lga_id, neighbourhood, address)
       VALUES ($1, 'Test Biz', 'individual', '08031234567', $2, $3, 'Test', '1 Test St') RETURNING id`,
      [businessUser, place.s, place.l],
    )).rows[0]?.id as string;

    const requestId = (await q<{ id: string }>(
      `INSERT INTO service_requests (customer_id, service_id, title, description, state_id, lga_id, neighbourhood, street_address)
       VALUES ($1, $2, 'Test job', 'A test description', $3, $4, 'Test', '2 Test St') RETURNING id`,
      [customerId, place.svc, place.s, place.l],
    )).rows[0]?.id as string;
    await q('INSERT INTO service_request_recipients (request_id, business_id) VALUES ($1, $2)', [requestId, businessId]);
    const quotationId = (await q<{ id: string }>(
      `INSERT INTO quotations (request_id, business_id, labour_kobo, materials_kobo, transport_kobo, other_kobo, total_kobo, duration_days, proposed_start_date, valid_until)
       VALUES ($1, $2, $3, 0, 0, 0, $3, 1, '2999-01-01', '2999-01-01') RETURNING id`,
      [requestId, businessId, TOTAL],
    )).rows[0]?.id as string;
    bookingId = (await q<{ id: string }>(
      `INSERT INTO bookings (request_id, quotation_id, customer_id, business_id, agreed_total_kobo, quote_snapshot)
       VALUES ($1, $2, $3, $4, $5, '{}'::jsonb) RETURNING id`,
      [requestId, quotationId, customerId, businessId, TOTAL],
    )).rows[0]?.id as string;
  });

  afterAll(async () => {
    if (client) {
      try { await client.query('ROLLBACK'); } catch { /* connection may not have opened */ }
      client.release();
    }
    if (pool) await pool.end();
  });

  it('marks a payment successful when Paystack confirms the right amount', async () => {
    const ref = await newPayment(2_000_000);
    expect((await applyVerifiedInTx(tx, paystackSays(ref, {}))).result).toBe('applied');
    expect(await statusOf(ref)).toMatchObject({ status: 'success', needs_review: false });
  });

  it('is idempotent: confirming the same payment twice changes nothing', async () => {
    const ref = await newPayment(2_000_000);
    const t = paystackSays(ref, {});
    expect((await applyVerifiedInTx(tx, t)).result).toBe('applied');
    expect((await applyVerifiedInTx(tx, t)).result).toBe('already_processed');
  });

  it('never marks a payment successful when the amount does not match', async () => {
    const ref = await newPayment(2_000_000);
    const outcome = await applyVerifiedInTx(tx, paystackSays(ref, { amount: 100 }));
    expect(outcome.result).toBe('flagged');
    expect(await statusOf(ref)).toMatchObject({ status: 'failed', needs_review: true });
  });

  it('does not mark a payment successful for a failed or abandoned transaction', async () => {
    const failed = await newPayment(2_000_000);
    expect((await applyVerifiedInTx(tx, paystackSays(failed, { status: 'failed' }))).result).toBe('recorded_failure');
    expect((await statusOf(failed))?.status).toBe('failed');

    const ongoing = await newPayment(2_000_000);
    expect((await applyVerifiedInTx(tx, paystackSays(ongoing, { status: 'ongoing' }))).result).toBe('not_paid_yet');
    expect((await statusOf(ongoing))?.status).toBe('pending');
  });

  it('ignores a reference that is not ours', async () => {
    expect((await applyVerifiedInTx(tx, paystackSays('SOMEONE-ELSES-REF', {}))).result).toBe('unknown_reference');
  });

  it('flags a payment that would overpay the booking, instead of hiding it', async () => {
    // Earlier tests already paid some of this booking. Add enough to go over the total.
    const ref = await newPayment(TOTAL);
    const outcome = await applyVerifiedInTx(tx, paystackSays(ref, { amount: TOTAL }));
    expect(outcome.result).toBe('flagged');
    expect(await statusOf(ref)).toMatchObject({ status: 'success', needs_review: true });
  });

  it('lets the database refuse a payment whose split does not add up', async () => {
    await q('SAVEPOINT bad');
    let code: string | undefined;
    try {
      await q(
        `INSERT INTO payments (booking_id, customer_id, business_id, kind, amount_kobo, reference, commission_bps, commission_kobo, business_amount_kobo)
         VALUES ($1, $2, $3, 'full', 1000, 'HC-bad-split', 1000, 100, 999)`,
        [bookingId, customerId, businessId],
      );
    } catch (error) {
      code = (error as { code?: string }).code;
    }
    await q('ROLLBACK TO SAVEPOINT bad');
    expect(code).toBe('23514');
  });
});