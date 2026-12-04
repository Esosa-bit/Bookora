import crypto from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Db } from '../src/database/pool';
import * as disputes from '../src/database/repositories/dispute.repository';
import * as payments from '../src/database/repositories/payment.repository';
import * as refunds from '../src/database/repositories/refund.repository';
import * as reviews from '../src/database/repositories/review.repository';
import { refreshRating } from '../src/services/review.service';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url || process.env.RUN_DB_INTEGRATION_TESTS !== 'true')('reviews, disputes and refunds (database)', () => {
  let pool!: Pool;
  let client!: PoolClient;
  let tx: Db;
  let place = { s: 0, l: 0, svc: 0 };
  let customer = '';
  let otherCustomer = '';
  let adminUser = '';
  let business = '';

  const q = <T extends Record<string, unknown>>(text: string, params: unknown[] = []) => tx.query<T>(text, params);
  const newUser = async (role: string) =>
    (await q<{ id: string }>(
      `INSERT INTO users (email, password_hash, full_name, phone, role) VALUES ($1, 'x', 'Test User', '08031234567', $2) RETURNING id`,
      [`t-${crypto.randomUUID()}@example.com`, role],
    )).rows[0]?.id as string;
  const newBusiness = async () =>
    (await q<{ id: string }>(
      `INSERT INTO businesses (user_id, business_name, business_type, contact_phone, state_id, lga_id, neighbourhood, address)
       VALUES ($1, 'Test Biz', 'individual', '08031234567', $2, $3, 'Test', '1 Test St') RETURNING id`,
      [await newUser('business'), place.s, place.l],
    )).rows[0]?.id as string;

  async function newBooking(businessId: string, status = 'customer_confirmed') {
    const requestId = (await q<{ id: string }>(
      `INSERT INTO service_requests (customer_id, service_id, title, description, state_id, lga_id, neighbourhood, street_address)
       VALUES ($1, $2, 'Test job', 'A test description', $3, $4, 'Test', '2 Test St') RETURNING id`,
      [customer, place.svc, place.s, place.l],
    )).rows[0]?.id as string;
    await q('INSERT INTO service_request_recipients (request_id, business_id) VALUES ($1, $2)', [requestId, businessId]);
    const quotationId = (await q<{ id: string }>(
      `INSERT INTO quotations (request_id, business_id, labour_kobo, materials_kobo, transport_kobo, other_kobo, total_kobo, duration_days, proposed_start_date, valid_until)
       VALUES ($1, $2, 100000, 0, 0, 0, 100000, 1, '2999-01-01', '2999-01-01') RETURNING id`,
      [requestId, businessId],
    )).rows[0]?.id as string;
    return (await q<{ id: string }>(
      `INSERT INTO bookings (request_id, quotation_id, customer_id, business_id, agreed_total_kobo, quote_snapshot, status)
       VALUES ($1, $2, $3, $4, 100000, '{}'::jsonb, $5) RETURNING id`,
      [requestId, quotationId, customer, businessId, status],
    )).rows[0]?.id as string;
  }

  /** A failed statement aborts the transaction, so each attempt gets a savepoint. */
  async function dbErrorCode(run: () => Promise<unknown>): Promise<string | undefined> {
    await q('SAVEPOINT attempt');
    let code: string | undefined;
    try {
      await run();
    } catch (error) {
      code = (error as { code?: string }).code;
    }
    await q('ROLLBACK TO SAVEPOINT attempt');
    return code;
  }

  const badges = async (businessId: string) =>
    (await q<{ badge: string }>('SELECT badge FROM business_badges WHERE business_id = $1', [businessId])).rows.map((r) => r.badge);

  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 1 });
    client = await pool.connect();
    await client.query('BEGIN');
    tx = { query: (text, params = []) => client.query(text, params) };

    const found = (await q<{ s: number; l: number; svc: number }>(
      `SELECT s.id AS s, l.id AS l, (SELECT id FROM services ORDER BY id LIMIT 1) AS svc
       FROM states s JOIN lgas l ON l.state_id = s.id WHERE s.code = 'LA' AND l.name = 'Ikeja'`,
    )).rows[0];
    if (!found) throw new Error('Run npm run seed:locations first');
    place = found;

    customer = await newUser('customer');
    otherCustomer = await newUser('customer');
    adminUser = await newUser('admin');
    business = await newBusiness();
  });

  afterAll(async () => {
    if (client) {
      try { await client.query('ROLLBACK'); } catch { /* connection may not have opened */ }
      client.release();
    }
    if (pool) await pool.end();
  });

  it('allows one review per booking', async () => {
    const booking = await newBooking(business);
    await reviews.insertReview({ bookingId: booking, customerId: customer, businessId: business, rating: 5, comment: 'Great' }, tx);
    expect(await dbErrorCode(() => reviews.insertReview({ bookingId: booking, customerId: customer, businessId: business, rating: 4, comment: '' }, tx))).toBe('23505');
  });

  it('refuses a review from someone who is not the booking\'s customer', async () => {
    const booking = await newBooking(business);
    expect(await dbErrorCode(() => reviews.insertReview({ bookingId: booking, customerId: otherCustomer, businessId: business, rating: 5, comment: '' }, tx))).toBe('23503');
  });

  it('refuses a rating outside 1 to 5', async () => {
    const booking = await newBooking(business);
    expect(await dbErrorCode(() => reviews.insertReview({ bookingId: booking, customerId: customer, businessId: business, rating: 6, comment: '' }, tx))).toBe('23514');
  });

  it('works out the average from published reviews only', async () => {
    const rated = await newBusiness();
    const first = await newBooking(rated);
    const second = await newBooking(rated);
    const firstReview = await reviews.insertReview({ bookingId: first, customerId: customer, businessId: rated, rating: 5, comment: '' }, tx);
    await reviews.insertReview({ bookingId: second, customerId: customer, businessId: rated, rating: 4, comment: '' }, tx);

    expect(await refreshRating(rated, tx)).toEqual({ average: 4.5, count: 2 });

    await reviews.setStatus(firstReview, 'hidden', adminUser, 'Abusive', tx);
    expect(await refreshRating(rated, tx)).toEqual({ average: 4, count: 1 });
  });

  it('adds Top Rated automatically at 5 great reviews, and removes it when one is hidden', async () => {
    const star = await newBusiness();
    const ids: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      const booking = await newBooking(star);
      ids.push(await reviews.insertReview({ bookingId: booking, customerId: customer, businessId: star, rating: 5, comment: '' }, tx));
    }
    await refreshRating(star, tx);
    expect(await badges(star)).toContain('top_rated');

    await reviews.setStatus(ids[0] as string, 'hidden', adminUser, 'Test', tx);
    await refreshRating(star, tx);
    expect(await badges(star)).not.toContain('top_rated'); // only 4 published reviews now

    await reviews.setStatus(ids[0] as string, 'published', null, null, tx);
    await refreshRating(star, tx);
    expect(await badges(star)).toContain('top_rated');
  });

  it('allows only one unresolved dispute per booking, and never resolves one without a decision', async () => {
    const booking = await newBooking(business, 'confirmed');
    const first = await disputes.insertDispute({ bookingId: booking, openedBy: customer, openerRole: 'customer', category: 'no_show', description: 'The professional never arrived at all.' }, tx);

    expect(
      await dbErrorCode(() => disputes.insertDispute({ bookingId: booking, openedBy: customer, openerRole: 'customer', category: 'other', description: 'Another one for the same booking.' }, tx)),
    ).toBe('23505');

    expect(await dbErrorCode(() => q(`UPDATE disputes SET status = 'resolved' WHERE id = $1`, [first]))).toBe('23514');

    expect(await disputes.resolve(first, adminUser, 'customer_favoured', 'The customer was right.', tx)).toBe(true);
    expect(await disputes.resolve(first, adminUser, 'shared', 'Trying to decide twice.', tx)).toBe(false); // already resolved

    // Once resolved, a new dispute may be opened for the same booking.
    await expect(
      disputes.insertDispute({ bookingId: booking, openedBy: customer, openerRole: 'customer', category: 'other', description: 'A fresh problem has come up.' }, tx),
    ).resolves.toBeTruthy();
  });

  it('reserves refund money, frees it when a refund fails, and applies a webhook once', async () => {
    const booking = await newBooking(business);
    const reference = `HC-test-${crypto.randomBytes(6).toString('hex')}`;
    const paymentId = (await q<{ id: string }>(
      `INSERT INTO payments (booking_id, customer_id, business_id, kind, amount_kobo, reference, commission_bps, commission_kobo, business_amount_kobo, status)
       VALUES ($1, $2, $3, 'full', 1000000, $4, 1000, 100000, 900000, 'success') RETURNING id`,
      [booking, customer, business, reference],
    )).rows[0]?.id as string;

    const refund = await refunds.insertPending({ paymentId, amountKobo: 600_000, reason: 'Work not done', disputeId: null, recordedBy: adminUser }, tx);
    expect(await payments.sumRefunds(paymentId, tx)).toBe(600_000); // reserved

    await refunds.markFailed(refund, tx);
    expect(await payments.sumRefunds(paymentId, tx)).toBe(0); // freed again

    const second = await refunds.insertPending({ paymentId, amountKobo: 600_000, reason: 'Work not done', disputeId: null, recordedBy: adminUser }, tx);
    expect(await refunds.updateFromWebhook(null, reference, 'processed', tx)).toBe(1);
    expect(await refunds.updateFromWebhook(null, reference, 'processed', tx)).toBe(0); // repeating changes nothing

    const rows = await refunds.listForPayment(paymentId, tx);
    expect(rows.find((r) => r.id === second)?.status).toBe('processed');
    expect(await payments.sumRefunds(paymentId, tx)).toBe(600_000);
  });
});