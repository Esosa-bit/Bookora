import crypto from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Db } from '../src/database/pool';
import * as conversations from '../src/database/repositories/conversation.repository';
import * as notifications from '../src/database/repositories/notification.repository';
import { runBookingReminders } from '../src/services/reminder.service';
import { tomorrowInLagos } from '../src/utils/date';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url || process.env.RUN_DB_INTEGRATION_TESTS !== 'true')('messaging, notifications and reminders (database)', () => {
  let pool!: Pool;
  let client!: PoolClient;
  let tx: Db;
  let customer = '';
  let otherCustomer = '';
  let business1 = '';
  let business1User = '';
  let business2 = '';
  let requestId = '';
  let bookingId = '';

  const q = <T extends Record<string, unknown>>(text: string, params: unknown[] = []) => tx.query<T>(text, params);

  const newUser = async (role: string) =>
    (await q<{ id: string }>(
      `INSERT INTO users (email, password_hash, full_name, phone, role) VALUES ($1, 'x', 'Test User', '08031234567', $2) RETURNING id`,
      [`t-${crypto.randomUUID()}@example.com`, role],
    )).rows[0]?.id as string;

  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 1 });
    client = await pool.connect();
    await client.query('BEGIN');
    tx = { query: (text, params = []) => client.query(text, params) };

    const place = (await q<{ s: number; l: number; svc: number }>(
      `SELECT s.id AS s, l.id AS l, (SELECT id FROM services ORDER BY id LIMIT 1) AS svc
       FROM states s JOIN lgas l ON l.state_id = s.id WHERE s.code = 'LA' AND l.name = 'Ikeja'`,
    )).rows[0];
    if (!place) throw new Error('Run npm run seed:locations first');

    customer = await newUser('customer');
    otherCustomer = await newUser('customer');
    const makeBusiness = async () => {
      const userId = await newUser('business');
      const id = (await q<{ id: string }>(
        `INSERT INTO businesses (user_id, business_name, business_type, contact_phone, state_id, lga_id, neighbourhood, address)
         VALUES ($1, 'Test Biz', 'individual', '08031234567', $2, $3, 'Test', '1 Test St') RETURNING id`,
        [userId, place.s, place.l],
      )).rows[0]?.id as string;
      return { id, userId };
    };
    const b1 = await makeBusiness();
    business1 = b1.id;
    business1User = b1.userId;
    business2 = (await makeBusiness()).id;

    requestId = (await q<{ id: string }>(
      `INSERT INTO service_requests (customer_id, service_id, title, description, state_id, lga_id, neighbourhood, street_address)
       VALUES ($1, $2, 'Test job', 'A test description', $3, $4, 'Test', '2 Test St') RETURNING id`,
      [customer, place.svc, place.s, place.l],
    )).rows[0]?.id as string;
    await q('INSERT INTO service_request_recipients (request_id, business_id) VALUES ($1, $2)', [requestId, business1]);

    const quotationId = (await q<{ id: string }>(
      `INSERT INTO quotations (request_id, business_id, labour_kobo, materials_kobo, transport_kobo, other_kobo, total_kobo, duration_days, proposed_start_date, valid_until)
       VALUES ($1, $2, 100000, 0, 0, 0, 100000, 1, '2999-01-01', '2999-01-01') RETURNING id`,
      [requestId, business1],
    )).rows[0]?.id as string;
    bookingId = (await q<{ id: string }>(
      `INSERT INTO bookings (request_id, quotation_id, customer_id, business_id, agreed_total_kobo, quote_snapshot, status, scheduled_start)
       VALUES ($1, $2, $3, $4, 100000, '{}'::jsonb, 'confirmed', $5::date) RETURNING id`,
      [requestId, quotationId, customer, business1, tomorrowInLagos()],
    )).rows[0]?.id as string;
  });

  afterAll(async () => {
    if (client) {
      try { await client.query('ROLLBACK'); } catch { /* connection may not have opened */ }
      client.release();
    }
    if (pool) await pool.end();
  });

  it('keeps exactly one conversation per customer and business pair', async () => {
    const first = await conversations.findOrCreate(customer, business1, tx);
    const again = await conversations.findOrCreate(customer, business1, tx);
    const other = await conversations.findOrCreate(customer, business2, tx);
    expect(again).toBe(first);
    expect(other).not.toBe(first);
  });

  it('counts unread messages per side, and sending counts as reading', async () => {
    const id = await conversations.findOrCreate(customer, business1, tx);

    await conversations.insertMessage(id, business1User, null, 'Hello from the business', tx);
    await conversations.touchSent(id, 'business', tx);
    await conversations.insertMessage(id, business1User, requestId, 'A second one', tx);
    await conversations.touchSent(id, 'business', tx);

    expect(await conversations.unreadForConversation(id, 'customer', tx)).toBe(2); // the customer has not looked yet
    expect(await conversations.unreadForConversation(id, 'business', tx)).toBe(0); // the sender has seen their own messages
    expect(await conversations.unreadTotal(customer, 'customer', tx)).toBeGreaterThanOrEqual(2);

    await conversations.markRead(id, 'customer', tx);
    expect(await conversations.unreadForConversation(id, 'customer', tx)).toBe(0);
  });

  it('only links a request to the customer who made it and the business that received it', async () => {
    expect(await conversations.requestLinksParties(requestId, customer, business1, tx)).toBe(true);
    expect(await conversations.requestLinksParties(requestId, customer, business2, tx)).toBe(false); // never received it
    expect(await conversations.requestLinksParties(requestId, otherCustomer, business1, tx)).toBe(false); // not their request
  });

  it('lets a user mark only their own notifications as read', async () => {
    const mine = await notifications.insertNotification({ userId: customer, type: 'new_quotation', title: 'Mine', body: null, link: null }, tx);
    expect(await notifications.unreadCount(customer, tx)).toBeGreaterThanOrEqual(1);

    expect(await notifications.markRead(otherCustomer, mine.id, tx)).toBe(false); // someone else cannot
    expect(await notifications.markRead(customer, mine.id, tx)).toBe(true);

    await notifications.insertNotification({ userId: customer, type: 'booking_update', title: 'Another', body: null, link: null }, tx);
    expect(await notifications.markAllRead(customer, tx)).toBeGreaterThanOrEqual(1);
    expect(await notifications.unreadCount(customer, tx)).toBe(0);
  });

  it('sends a booking reminder exactly once, even if the job runs twice', async () => {
    await notifications.markAllRead(customer, tx);
    await runBookingReminders(tx);
    await runBookingReminders(tx);

    const claims = await q<{ n: number }>('SELECT COUNT(*)::int AS n FROM booking_reminders WHERE booking_id = $1', [bookingId]);
    expect(claims.rows[0]?.n).toBe(1);

    const reminders = await q<{ n: number }>(
      `SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND type = 'booking_reminder'`,
      [customer],
    );
    expect(reminders.rows[0]?.n).toBe(1); // one reminder, not two
  });
}, 30000); // 30s timeout because of the reminder test