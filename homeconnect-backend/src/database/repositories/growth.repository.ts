import { db, type Db } from '../pool';

export interface PlanRow {
  id: number;
  code: string;
  name: string;
  priceKobo: number;
  featuredSlots: number;
  description: string | null;
  isActive: boolean;
  sortOrder: number;
}

export interface FeaturedRow {
  id: string;
  businessId: string;
  businessName: string;
  startsOn: string;
  endsOn: string;
  note: string | null;
  state: 'upcoming' | 'active' | 'ended';
}

const PLAN_COLUMNS = `id, code, name, price_kobo::float8 AS "priceKobo", featured_slots AS "featuredSlots", description,
  is_active AS "isActive", sort_order AS "sortOrder"`;

export async function listPlans(activeOnly: boolean, d: Db = db): Promise<PlanRow[]> {
  const result = await d.query<PlanRow>(
    `SELECT ${PLAN_COLUMNS} FROM subscription_plans WHERE (NOT $1::boolean OR is_active) ORDER BY sort_order, id`,
    [activeOnly],
  );
  return result.rows;
}

export async function updatePlan(id: number, p: { name: string; priceKobo: number; featuredSlots: number; description: string; isActive: boolean }, d: Db = db): Promise<boolean> {
  const result = await d.query(
    'UPDATE subscription_plans SET name = $2, price_kobo = $3, featured_slots = $4, description = $5, is_active = $6 WHERE id = $1',
    [id, p.name, p.priceKobo, p.featuredSlots, p.description || null, p.isActive],
  );
  return (result.rowCount ?? 0) > 0;
}

/** A business with no subscription row is on the Basic plan. */
export async function getBusinessPlan(businessId: string, d: Db = db): Promise<PlanRow | null> {
  const result = await d.query<PlanRow>(
    `SELECT ${PLAN_COLUMNS} FROM subscription_plans
     WHERE id = COALESCE((SELECT plan_id FROM business_subscriptions WHERE business_id = $1),
                         (SELECT id FROM subscription_plans WHERE code = 'basic'))`,
    [businessId],
  );
  return result.rows[0] ?? null;
}

export async function assignPlan(businessId: string, planId: number, adminId: string, d: Db = db): Promise<void> {
  await d.query(
    `INSERT INTO business_subscriptions (business_id, plan_id, assigned_by) VALUES ($1, $2, $3)
     ON CONFLICT (business_id) DO UPDATE SET plan_id = EXCLUDED.plan_id, assigned_by = EXCLUDED.assigned_by, started_at = NOW()`,
    [businessId, planId, adminId],
  );
}

/** Listings that overlap the proposed dates. Used to enforce the plan's limit. */
export async function countOverlapping(businessId: string, startsOn: string, endsOn: string, d: Db = db): Promise<number> {
  const result = await d.query<{ count: number }>(
    `SELECT COUNT(*)::int AS count FROM featured_listings
     WHERE business_id = $1 AND starts_on <= $3::date AND ends_on >= $2::date`,
    [businessId, startsOn, endsOn],
  );
  return result.rows[0]?.count ?? 0;
}

export async function insertFeatured(
  f: { businessId: string; startsOn: string; endsOn: string; note: string | null; createdBy: string },
  d: Db = db,
): Promise<string> {
  const result = await d.query<{ id: string }>(
    `INSERT INTO featured_listings (business_id, starts_on, ends_on, note, created_by) VALUES ($1, $2::date, $3::date, $4, $5) RETURNING id`,
    [f.businessId, f.startsOn, f.endsOn, f.note, f.createdBy],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Featured insert returned no row');
  return row.id;
}

export async function deleteFeatured(id: string, d: Db = db): Promise<boolean> {
  const result = await d.query('DELETE FROM featured_listings WHERE id = $1', [id]);
  return (result.rowCount ?? 0) > 0;
}

const FEATURED_SELECT = `
  SELECT f.id, f.business_id AS "businessId", b.business_name AS "businessName", f.starts_on::text AS "startsOn",
         f.ends_on::text AS "endsOn", f.note,
         CASE WHEN f.ends_on < $1::date THEN 'ended' WHEN f.starts_on > $1::date THEN 'upcoming' ELSE 'active' END AS state
  FROM featured_listings f JOIN businesses b ON b.id = f.business_id`;

export async function listFeatured(today: string, d: Db = db): Promise<FeaturedRow[]> {
  const result = await d.query<FeaturedRow>(`${FEATURED_SELECT} ORDER BY f.ends_on DESC, f.starts_on DESC LIMIT 200`, [today]);
  return result.rows;
}

export async function listFeaturedForBusiness(businessId: string, today: string, d: Db = db): Promise<FeaturedRow[]> {
  const result = await d.query<FeaturedRow>(`${FEATURED_SELECT} WHERE f.business_id = $2 ORDER BY f.ends_on DESC`, [today, businessId]);
  return result.rows;
}

export async function listActiveBusinessIds(today: string, d: Db = db): Promise<string[]> {
  const result = await d.query<{ businessId: string }>(
    `SELECT DISTINCT business_id AS "businessId" FROM featured_listings WHERE starts_on <= $1::date AND ends_on >= $1::date`,
    [today],
  );
  return result.rows.map((row) => row.businessId);
}