import crypto from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Db } from '../src/database/pool';
import * as content from '../src/database/repositories/adminContent.repository';
import * as directory from '../src/database/repositories/adminDirectory.repository';
import * as growth from '../src/database/repositories/growth.repository';
import * as support from '../src/database/repositories/support.repository';
import { lagosToday } from '../src/utils/date';
import { likePattern } from '../src/utils/like';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url || process.env.RUN_DB_INTEGRATION_TESTS !== 'true')('admin platform rules (database)', () => {
  let pool!: Pool;
  let client!: PoolClient;
  let tx: Db;
  let place = { s: 0, l: 0 };
  let adminUser = '';

  const q = <T extends Record<string, unknown>>(text: string, params: unknown[] = []) => tx.query<T>(text, params);
  const newUser = async (role: string, name = 'Test User', status = 'active') =>
    (await q<{ id: string }>(
      `INSERT INTO users (email, password_hash, full_name, phone, role, status) VALUES ($1, 'x', $2, '08031234567', $3, $4) RETURNING id`,
      [`t-${crypto.randomUUID()}@example.com`, name, role, status],
    )).rows[0]?.id as string;
  const newBusiness = async (name = 'Test Biz') => {
    const userId = await newUser('business', name);
    const id = (await q<{ id: string }>(
      `INSERT INTO businesses (user_id, business_name, business_type, contact_phone, state_id, lga_id, neighbourhood, address)
       VALUES ($1, $2, 'individual', '08031234567', $3, $4, 'Test', '1 Test St') RETURNING id`,
      [userId, name, place.s, place.l],
    )).rows[0]?.id as string;
    return { id, userId };
  };

  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 1 });
    client = await pool.connect();
    await client.query('BEGIN');
    tx = { query: (text, params = []) => client.query(text, params) };
    const found = (await q<{ s: number; l: number }>(
      `SELECT s.id AS s, l.id AS l FROM states s JOIN lgas l ON l.state_id = s.id WHERE s.code = 'LA' AND l.name = 'Ikeja'`,
    )).rows[0];
    if (!found) throw new Error('Run npm run seed:locations first');
    place = found;
    adminUser = await newUser('admin');
  });

  afterAll(async () => {
    if (client) {
      try { await client.query('ROLLBACK'); } catch { /* connection may not have opened */ }
      client.release();
    }
    if (pool) await pool.end();
  });

  it('searches users by name without letting wildcards match everything', async () => {
    const literal = await newUser('customer', 'Zed 50% Discount');
    const other = await newUser('customer', 'Zed Fifty Discount');
    const rows = await directory.listUsers({ role: 'customer', pattern: likePattern('50%'), status: null, verification: null, limit: 50, offset: 0 }, tx);
    const ids = rows.map((r) => r.id);
    expect(ids).toContain(literal);
    expect(ids).not.toContain(other); // "50%" means the literal text, not "50 followed by anything"
  });

  it('lists customers and businesses separately', async () => {
    const business = await newBusiness('Zed Beauty Studio');
    const asBusinesses = await directory.listUsers({ role: 'business', pattern: likePattern('Zed Beauty'), status: null, verification: null, limit: 20, offset: 0 }, tx);
    expect(asBusinesses.map((r) => r.businessId)).toContain(business.id);
    const asCustomers = await directory.listUsers({ role: 'customer', pattern: likePattern('Zed Beauty'), status: null, verification: null, limit: 20, offset: 0 }, tx);
    expect(asCustomers.map((r) => r.id)).not.toContain(business.userId);
  });

  it('puts a business without a subscription on the Basic plan, and enforces featured limits by dates', async () => {
    const { id } = await newBusiness();
    expect((await growth.getBusinessPlan(id, tx))?.code).toBe('basic');
    expect((await growth.getBusinessPlan(id, tx))?.featuredSlots).toBe(0);

    const pro = (await growth.listPlans(false, tx)).find((plan) => plan.code === 'professional');
    expect(pro?.featuredSlots).toBe(1);
    await growth.assignPlan(id, pro?.id as number, adminUser, tx);
    expect((await growth.getBusinessPlan(id, tx))?.code).toBe('professional');

    await growth.insertFeatured({ businessId: id, startsOn: '2030-03-01', endsOn: '2030-03-31', note: null, createdBy: adminUser }, tx);
    expect(await growth.countOverlapping(id, '2030-03-15', '2030-04-15', tx)).toBe(1); // overlaps
    expect(await growth.countOverlapping(id, '2030-04-01', '2030-04-30', tx)).toBe(0); // free
  });

  it('shows a business in the Sponsored pool only during its dates', async () => {
    const { id } = await newBusiness();
    const today = lagosToday();
    await growth.insertFeatured({ businessId: id, startsOn: today, endsOn: today, note: null, createdBy: adminUser }, tx);

    expect(await growth.listActiveBusinessIds(today, tx)).toContain(id);
    expect(await growth.listActiveBusinessIds('2999-01-01', tx)).not.toContain(id);
  });

  it('sends an announcement only to active users in the audience', async () => {
    const activeBusiness = await newUser('business');
    const suspendedBusiness = await newUser('business', 'Suspended', 'suspended');
    const customer = await newUser('customer');

    const delivered = await content.broadcast({ title: 'Test notice', body: 'Hello everyone', roles: ['business'] }, tx);
    const userIds = delivered.map((row) => row.userId);
    expect(userIds).toContain(activeBusiness);
    expect(userIds).not.toContain(suspendedBusiness);
    expect(userIds).not.toContain(customer);
  });

  it('suspends an account and reports its role', async () => {
    const userId = await newUser('customer');
    expect(await directory.setUserStatus(userId, 'suspended', tx)).toEqual({ role: 'customer' });
    const after = await directory.listUsers({ role: 'customer', pattern: null, status: 'suspended', verification: null, limit: 500, offset: 0 }, tx);
    expect(after.map((r) => r.id)).toContain(userId);
  });

  it('returns one row per day for the reports, in order, including quiet days', async () => {
    await newUser('customer'); // a signup today
    const series = await directory.dailySeries(7, tx);
    expect(series).toHaveLength(7);
    expect([...series].map((p) => p.day)).toEqual([...series].map((p) => p.day).sort());
    expect(series[6]?.signups).toBeGreaterThanOrEqual(1);
  });

  it('keeps a guest ticket and a user ticket apart', async () => {
    const userId = await newUser('customer', 'Ticket Owner');
    const guest = await support.createTicket({ userId: null, name: 'Visitor', email: 'visitor@example.com', subject: 'A question', category: 'other', source: 'contact_form' }, tx);
    await support.addMessage(guest, null, 'guest', 'Hello, how do I join?', tx);
    const owned = await support.createTicket({ userId, name: 'Ticket Owner', email: 'owner@example.com', subject: 'Payment', category: 'payment', source: 'help' }, tx);

    expect((await support.findTicket(guest, tx))?.userId).toBeNull();
    expect((await support.listForUser(userId, tx)).map((t) => t.id)).toEqual([owned]); // the guest ticket is not theirs
    expect((await support.listMessages(guest, tx))[0]?.authorName).toBe('Visitor');
  });
});