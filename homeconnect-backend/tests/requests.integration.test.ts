import crypto from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Db } from '../src/database/pool';
import { insertMatchingRecipients } from '../src/database/repositories/request.repository';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url || process.env.RUN_DB_INTEGRATION_TESTS !== 'true')('request routing and quotation rules (database)', () => {
  let pool!: Pool;
  let client!: PoolClient;
  let tx: Db;
  let serviceId = 0;
  let otherServiceId = 0;
  let customerId = '';
  const place = { lagos: 0, ikeja: 0, edo: 0, oredo: 0 };
  const b = { a: '', d: '', edo: '', c: '' }; // A: Lagos+emergency, D: Lagos, Edo: Edo, C: Lagos but different service

  async function seedBusiness(opts: { stateId: number; lgaId: number; service: number; emergency: boolean }) {
    const user = await tx.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, full_name, phone, role) VALUES ($1, 'x', 'Test Biz', '08031234567', 'business') RETURNING id`,
      [`t-${crypto.randomUUID()}@example.com`],
    );
    const biz = await tx.query<{ id: string }>(
      `INSERT INTO businesses (user_id, business_name, business_type, contact_phone, state_id, lga_id, neighbourhood, address, accepts_emergency)
       VALUES ($1, 'Test Biz', 'individual', '08031234567', $2, $3, 'Test', '1 Test St', $4) RETURNING id`,
      [user.rows[0]?.id, opts.stateId, opts.lgaId, opts.emergency],
    );
    const id = biz.rows[0]?.id as string;
    await tx.query('INSERT INTO business_coverage_areas (business_id, state_id, lga_id) VALUES ($1, $2, $3)', [id, opts.stateId, opts.lgaId]);
    await tx.query(
      `INSERT INTO business_services (business_id, service_id, pricing_type) VALUES ($1, $2, 'quote')`,
      [id, opts.service],
    );
    return id;
  }

  async function newRequest(stateId: number, lgaId: number) {
    const r = await tx.query<{ id: string }>(
      `INSERT INTO service_requests (customer_id, service_id, title, description, state_id, lga_id, neighbourhood, street_address)
       VALUES ($1, $2, 'Test request', 'A test description', $3, $4, 'Test', '2 Test St') RETURNING id`,
      [customerId, serviceId, stateId, lgaId],
    );
    return r.rows[0]?.id as string;
  }

  /** Who (from our fixtures only) received the request? */
  async function routed(requestId: string, p: { stateId: number; lgaId: number; emergency?: boolean; target?: string | null }) {
    await insertMatchingRecipients(
      { requestId, serviceId, stateId: p.stateId, lgaId: p.lgaId, emergency: p.emergency ?? false, targetBusinessId: p.target ?? null, limit: 20 },
      tx,
    );
    const rows = await tx.query<{ business_id: string }>('SELECT business_id FROM service_request_recipients WHERE request_id = $1', [requestId]);
    return rows.rows.map((r) => r.business_id).filter((id) => Object.values(b).includes(id)).sort();
  }

  /** A failed statement aborts the transaction, so each attempt gets a savepoint. */
  async function expectDbError(code: string, run: () => Promise<unknown>) {
    await tx.query('SAVEPOINT attempt');
    let failed: string | undefined;
    try {
      await run();
    } catch (error) {
      failed = (error as { code?: string }).code;
    }
    await tx.query('ROLLBACK TO SAVEPOINT attempt');
    expect(failed).toBe(code);
  }

  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 1 });
    client = await pool.connect();
    await client.query('BEGIN');
    tx = { query: (text, params = []) => client.query(text, params) };

    const services = await tx.query<{ id: number }>(
      `SELECT s.id FROM services s JOIN service_categories c ON c.id = s.category_id WHERE c.slug = 'nail-techs' ORDER BY s.id LIMIT 2`,
    );
    serviceId = services.rows[0]?.id ?? 0;
    otherServiceId = services.rows[1]?.id ?? 0;

    const where = async (code: string, lga: string) =>
      (await tx.query<{ s: number; l: number }>(
        `SELECT s.id AS s, l.id AS l FROM states s JOIN lgas l ON l.state_id = s.id WHERE s.code = $1 AND l.name = $2`,
        [code, lga],
      )).rows[0];
    const lagos = await where('LA', 'Ikeja');
    const edo = await where('ED', 'Oredo');
    place.lagos = lagos?.s ?? 0; place.ikeja = lagos?.l ?? 0; place.edo = edo?.s ?? 0; place.oredo = edo?.l ?? 0;

    const customer = await tx.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, full_name, phone, role) VALUES ($1, 'x', 'Test Customer', '08031234567', 'customer') RETURNING id`,
      [`c-${crypto.randomUUID()}@example.com`],
    );
    customerId = customer.rows[0]?.id as string;

    b.a = await seedBusiness({ stateId: place.lagos, lgaId: place.ikeja, service: serviceId, emergency: true });
    b.d = await seedBusiness({ stateId: place.lagos, lgaId: place.ikeja, service: serviceId, emergency: false });
    b.edo = await seedBusiness({ stateId: place.edo, lgaId: place.oredo, service: serviceId, emergency: false });
    b.c = await seedBusiness({ stateId: place.lagos, lgaId: place.ikeja, service: otherServiceId, emergency: true });
  });

  afterAll(async () => {
    if (client) {
      try { await client.query('ROLLBACK'); } catch { /* connection may not have opened */ }
      client.release();
    }
    if (pool) await pool.end();
  });

  it('routes a request only to businesses that offer the service and cover the place', async () => {
    const got = await routed(await newRequest(place.lagos, place.ikeja), { stateId: place.lagos, lgaId: place.ikeja });
    expect(got).toEqual([b.a, b.d].sort()); // not Edo (wrong place), not C (different service)
  });

  it('sends emergency requests only to businesses that take emergencies', async () => {
    const got = await routed(await newRequest(place.lagos, place.ikeja), { stateId: place.lagos, lgaId: place.ikeja, emergency: true });
    expect(got).toEqual([b.a]);
  });

  it('sends a targeted request to one business, and only if it fits', async () => {
    const edoRequest = await routed(await newRequest(place.edo, place.oredo), { stateId: place.edo, lgaId: place.oredo, target: b.edo });
    expect(edoRequest).toEqual([b.edo]);

    const wrongPlace = await routed(await newRequest(place.lagos, place.ikeja), { stateId: place.lagos, lgaId: place.ikeja, target: b.edo });
    expect(wrongPlace).toEqual([]);
  });

  it('refuses a quotation from a business that never received the request', async () => {
    const requestId = await newRequest(place.lagos, place.ikeja);
    await routed(requestId, { stateId: place.lagos, lgaId: place.ikeja });
    await expectDbError('23503', () =>
      tx.query(
        `INSERT INTO quotations (request_id, business_id, labour_kobo, materials_kobo, transport_kobo, other_kobo, total_kobo, duration_days, proposed_start_date, valid_until)
         VALUES ($1, $2, 100, 0, 0, 0, 100, 1, '2999-01-01', '2999-01-01')`,
        [requestId, b.c], // C was not a recipient
      ),
    );
  });

  it('refuses a quotation whose total is not the sum of its parts', async () => {
    const requestId = await newRequest(place.lagos, place.ikeja);
    await routed(requestId, { stateId: place.lagos, lgaId: place.ikeja });
    await expectDbError('23514', () =>
      tx.query(
        `INSERT INTO quotations (request_id, business_id, labour_kobo, materials_kobo, transport_kobo, other_kobo, total_kobo, duration_days, proposed_start_date, valid_until)
         VALUES ($1, $2, 100, 50, 0, 0, 999, 1, '2999-01-01', '2999-01-01')`,
        [requestId, b.a],
      ),
    );
  });

  it('accepts a valid quotation from a recipient, but only one per business per request', async () => {
    const requestId = await newRequest(place.lagos, place.ikeja);
    await routed(requestId, { stateId: place.lagos, lgaId: place.ikeja });
    const insert = () =>
      tx.query(
        `INSERT INTO quotations (request_id, business_id, labour_kobo, materials_kobo, transport_kobo, other_kobo, total_kobo, duration_days, proposed_start_date, valid_until)
         VALUES ($1, $2, 100, 50, 25, 25, 200, 1, '2999-01-01', '2999-01-01')`,
        [requestId, b.a],
      );
    await insert();
    await expectDbError('23505', insert);
  });
});