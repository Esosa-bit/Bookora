import crypto from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Db } from '../src/database/pool';
import { searchBusinesses, type SearchParams } from '../src/database/repositories/search.repository';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url || process.env.RUN_DB_INTEGRATION_TESTS !== 'true')('business search against the database', () => {
  let pool!: Pool;
  let client!: PoolClient;
  let tx: Db;
  let categoryId = 0;
  let serviceId = 0;
  const ids = { lagos: '', edo: '', quote: '' }; // business ids: A (Lagos), B (Edo), C (Lagos, quote)
  const place = { lagosState: 0, ikeja: 0, edoState: 0, oredo: 0 };

  const base = (): SearchParams => ({
    categoryId, serviceId: null, stateId: null, lgaId: null, neighbourhood: null,
    budgetMinKobo: null, budgetMaxKobo: null, flexibleBudget: false, flexMaxKobo: null,
    onlyBusinessIds: null,
    preferredDate: null, emergencyOnly: false, sort: 'best_match', limit: 100, offset: 0,
  });
  const mine = async (p: SearchParams) =>
    (await searchBusinesses(p, tx)).filter((row) => Object.values(ids).includes(row.id));

  async function seedBusiness(opts: {
    stateId: number; lgaId: number; years: number;
    pricing: 'fixed' | 'range' | 'quote'; min: number | null; max: number | null;
  }): Promise<string> {
    const email = `test-${crypto.randomUUID()}@example.com`;
    const user = await tx.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, full_name, phone, role)
       VALUES ($1, 'x', 'Test Business', '08031234567', 'business') RETURNING id`,
      [email],
    );
    const business = await tx.query<{ id: string }>(
      `INSERT INTO businesses (user_id, business_name, business_type, years_experience, contact_phone,
                               state_id, lga_id, neighbourhood, address)
       VALUES ($1, 'Test Beauty Studio', 'individual', $2, '08031234567', $3, $4, 'Test', '1 Test Street') RETURNING id`,
      [user.rows[0]?.id, opts.years, opts.stateId, opts.lgaId],
    );
    const businessId = business.rows[0]?.id as string;
    await tx.query('INSERT INTO business_coverage_areas (business_id, state_id, lga_id) VALUES ($1, $2, $3)', [
      businessId, opts.stateId, opts.lgaId,
    ]);
    await tx.query(
      `INSERT INTO business_services (business_id, service_id, pricing_type, price_min_kobo, price_max_kobo)
       VALUES ($1, $2, $3, $4, $5)`,
      [businessId, serviceId, opts.pricing, opts.min, opts.max],
    );
    return businessId;
  }

  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 1 });
    client = await pool.connect();
    await client.query('BEGIN');
    tx = { query: (text, params = []) => client.query(text, params) };

    const service = await tx.query<{ id: number; category_id: number }>(
      `SELECT s.id, s.category_id FROM services s JOIN service_categories c ON c.id = s.category_id
       WHERE c.slug = 'nail-techs' ORDER BY s.id LIMIT 1`,
    );
    serviceId = service.rows[0]?.id ?? 0;
    categoryId = service.rows[0]?.category_id ?? 0;

    const where = async (code: string, lga: string) =>
      (
        await tx.query<{ state_id: number; lga_id: number }>(
          `SELECT s.id AS state_id, l.id AS lga_id FROM states s JOIN lgas l ON l.state_id = s.id
           WHERE s.code = $1 AND l.name = $2`,
          [code, lga],
        )
      ).rows[0];
    const lagos = await where('LA', 'Ikeja');
    const edo = await where('ED', 'Oredo');
    place.lagosState = lagos?.state_id ?? 0;
    place.ikeja = lagos?.lga_id ?? 0;
    place.edoState = edo?.state_id ?? 0;
    place.oredo = edo?.lga_id ?? 0;

    ids.lagos = await seedBusiness({ stateId: place.lagosState, lgaId: place.ikeja, years: 5, pricing: 'range', min: 1_000_000, max: 2_500_000 });
    ids.edo = await seedBusiness({ stateId: place.edoState, lgaId: place.oredo, years: 10, pricing: 'fixed', min: 5_000_000, max: 5_000_000 });
    ids.quote = await seedBusiness({ stateId: place.lagosState, lgaId: place.ikeja, years: 2, pricing: 'quote', min: null, max: null });
  });

  afterAll(async () => {
    if (client) {
      try { await client.query('ROLLBACK'); } catch { /* connection may not have opened */ }
      client.release();
    }
    if (pool) await pool.end();
  });

  it('only returns businesses that cover the chosen state', async () => {
    const found = (await mine({ ...base(), stateId: place.lagosState })).map((r) => r.id);
    expect(found).toContain(ids.lagos);
    expect(found).not.toContain(ids.edo);
  });

  it('marks a business based in the searched LGA as "home"', async () => {
    const row = (await mine({ ...base(), stateId: place.lagosState, lgaId: place.ikeja })).find((r) => r.id === ids.lagos);
    expect(row?.locationLevel).toBe(3);
    expect(row?.travelFeeApplies).toBe(false);
  });

  it('applies a strict budget by overlap and hides quotation-only services', async () => {
    const found = await mine({ ...base(), budgetMinKobo: 1_000_000, budgetMaxKobo: 3_000_000 });
    expect(found.map((r) => r.id)).toEqual([ids.lagos]);
    expect(found[0]?.service.budgetFit).toBe('within');
  });

  it('a flexible budget also shows prices up to 20% above, clearly marked', async () => {
    const found = await mine({
      ...base(), budgetMinKobo: 1_000_000, budgetMaxKobo: 4_500_000, flexibleBudget: true, flexMaxKobo: 5_400_000,
    });
    const fit = Object.fromEntries(found.map((r) => [r.id, r.service.budgetFit]));
    expect(fit[ids.lagos]).toBe('within');
    expect(fit[ids.edo]).toBe('above');
    expect(fit[ids.quote]).toBe('quote');
  });

  it('does not show the Edo price when the budget is strict', async () => {
    const found = await mine({ ...base(), budgetMinKobo: 1_000_000, budgetMaxKobo: 4_500_000 });
    expect(found.map((r) => r.id)).not.toContain(ids.edo);
  });

  it('sorts by lowest price', async () => {
    const found = await mine({ ...base(), sort: 'lowest_price' });
    const order = found.map((r) => r.id);
    expect(order.indexOf(ids.lagos)).toBeLessThan(order.indexOf(ids.edo));
    expect(order[order.length - 1]).toBe(ids.quote); // quotation-only has no price, so it goes last
  });
});