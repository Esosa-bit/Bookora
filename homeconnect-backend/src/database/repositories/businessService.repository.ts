import { db, type Db } from '../pool';
import type { PricingType } from '../../utils/pricing';

export interface BusinessServiceDto {
  id: string;
  serviceId: number;
  serviceName: string;
  categoryId: number;
  categoryName: string;
  pricingType: PricingType;
  priceMinKobo: number | null;
  priceMaxKobo: number | null;
  inspectionFeeKobo: number | null;
  emergencyFeeKobo: number | null;
  materialsIncluded: boolean;
  notes: string | null;
  isActive: boolean;
}

export interface BusinessServiceFields {
  serviceId: number;
  pricingType: PricingType;
  priceMinKobo: number | null;
  priceMaxKobo: number | null;
  inspectionFeeKobo: number | null;
  emergencyFeeKobo: number | null;
  materialsIncluded: boolean;
  notes: string | null;
  isActive: boolean;
}

export interface HoursRow {
  weekday: number;
  isOpen: boolean;
  openTime: string | null;
  closeTime: string | null;
}

export interface UnavailableDateDto {
  id: string;
  date: string;
  reason: string | null;
}

// BIGINT columns are cast to float8 so they come back as numbers, not text.
const SERVICE_SELECT = `
  SELECT bs.id, bs.service_id AS "serviceId", s.name AS "serviceName",
         c.id AS "categoryId", c.name AS "categoryName",
         bs.pricing_type AS "pricingType",
         bs.price_min_kobo::float8 AS "priceMinKobo", bs.price_max_kobo::float8 AS "priceMaxKobo",
         bs.inspection_fee_kobo::float8 AS "inspectionFeeKobo", bs.emergency_fee_kobo::float8 AS "emergencyFeeKobo",
         bs.materials_included AS "materialsIncluded", bs.notes, bs.is_active AS "isActive"
  FROM business_services bs
  JOIN services s ON s.id = bs.service_id
  JOIN service_categories c ON c.id = s.category_id`;

export async function listServices(businessId: string, d: Db = db): Promise<BusinessServiceDto[]> {
  const result = await d.query<BusinessServiceDto>(
    `${SERVICE_SELECT} WHERE bs.business_id = $1 ORDER BY c.name, s.name`,
    [businessId],
  );
  return result.rows;
}

/** For public profiles: hidden (inactive) services are left out. */
export async function listActiveServices(businessId: string, d: Db = db): Promise<BusinessServiceDto[]> {
  const result = await d.query<BusinessServiceDto>(
    `${SERVICE_SELECT} WHERE bs.business_id = $1 AND bs.is_active ORDER BY c.name, s.name`,
    [businessId],
  );
  return result.rows;
}

export async function findService(businessId: string, id: string, d: Db = db): Promise<BusinessServiceDto | null> {
  const result = await d.query<BusinessServiceDto>(`${SERVICE_SELECT} WHERE bs.business_id = $1 AND bs.id = $2`, [
    businessId,
    id,
  ]);
  return result.rows[0] ?? null;
}

export async function countServices(businessId: string, d: Db = db): Promise<number> {
  const result = await d.query<{ count: number }>(
    'SELECT COUNT(*)::int AS count FROM business_services WHERE business_id = $1',
    [businessId],
  );
  return result.rows[0]?.count ?? 0;
}

export async function insertService(businessId: string, f: BusinessServiceFields, d: Db = db): Promise<string> {
  const result = await d.query<{ id: string }>(
    `INSERT INTO business_services
       (business_id, service_id, pricing_type, price_min_kobo, price_max_kobo, inspection_fee_kobo,
        emergency_fee_kobo, materials_included, notes, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING id`,
    [
      businessId,
      f.serviceId,
      f.pricingType,
      f.priceMinKobo,
      f.priceMaxKobo,
      f.inspectionFeeKobo,
      f.emergencyFeeKobo,
      f.materialsIncluded,
      f.notes,
      f.isActive,
    ],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Service insert returned no row');
  return row.id;
}

export async function updateService(businessId: string, id: string, f: BusinessServiceFields, d: Db = db): Promise<void> {
  await d.query(
    `UPDATE business_services
     SET pricing_type = $3, price_min_kobo = $4, price_max_kobo = $5, inspection_fee_kobo = $6,
         emergency_fee_kobo = $7, materials_included = $8, notes = $9, is_active = $10, updated_at = NOW()
     WHERE business_id = $1 AND id = $2`,
    [
      businessId,
      id,
      f.pricingType,
      f.priceMinKobo,
      f.priceMaxKobo,
      f.inspectionFeeKobo,
      f.emergencyFeeKobo,
      f.materialsIncluded,
      f.notes,
      f.isActive,
    ],
  );
}

export async function deleteService(businessId: string, id: string, d: Db = db): Promise<boolean> {
  const result = await d.query('DELETE FROM business_services WHERE business_id = $1 AND id = $2', [businessId, id]);
  return (result.rowCount ?? 0) > 0;
}

// ---------- Working hours ----------

export async function getHours(businessId: string, d: Db = db): Promise<HoursRow[]> {
  const result = await d.query<HoursRow>(
    `SELECT weekday, is_open AS "isOpen",
            to_char(open_time, 'HH24:MI') AS "openTime", to_char(close_time, 'HH24:MI') AS "closeTime"
     FROM business_hours WHERE business_id = $1 ORDER BY weekday`,
    [businessId],
  );
  return result.rows;
}

export async function replaceHours(businessId: string, hours: HoursRow[], d: Db = db): Promise<void> {
  await d.query('DELETE FROM business_hours WHERE business_id = $1', [businessId]);
  await d.query(
    `INSERT INTO business_hours (business_id, weekday, is_open, open_time, close_time)
     SELECT $1::uuid, t.weekday, t.is_open, t.open_time, t.close_time
     FROM unnest($2::smallint[], $3::boolean[], $4::time[], $5::time[]) AS t(weekday, is_open, open_time, close_time)`,
    [
      businessId,
      hours.map((h) => h.weekday),
      hours.map((h) => h.isOpen),
      hours.map((h) => (h.isOpen ? h.openTime : null)),
      hours.map((h) => (h.isOpen ? h.closeTime : null)),
    ],
  );
}

export async function setAcceptsEmergency(businessId: string, value: boolean, d: Db = db): Promise<void> {
  await d.query('UPDATE businesses SET accepts_emergency = $2, updated_at = NOW() WHERE id = $1', [businessId, value]);
}

// ---------- Unavailable dates (future dates only are listed) ----------

export async function listUnavailableDates(businessId: string, d: Db = db): Promise<UnavailableDateDto[]> {
  const result = await d.query<UnavailableDateDto>(
    `SELECT id, unavailable_on::text AS date, reason
     FROM business_unavailable_dates
     WHERE business_id = $1 AND unavailable_on >= (NOW() AT TIME ZONE 'Africa/Lagos')::date
     ORDER BY unavailable_on`,
    [businessId],
  );
  return result.rows;
}

export async function upsertUnavailableDate(
  businessId: string,
  date: string,
  reason: string | null,
  d: Db = db,
): Promise<void> {
  await d.query(
    `INSERT INTO business_unavailable_dates (business_id, unavailable_on, reason) VALUES ($1, $2::date, $3)
     ON CONFLICT (business_id, unavailable_on) DO UPDATE SET reason = EXCLUDED.reason`,
    [businessId, date, reason],
  );
}

export async function deleteUnavailableDate(businessId: string, id: string, d: Db = db): Promise<boolean> {
  const result = await d.query('DELETE FROM business_unavailable_dates WHERE business_id = $1 AND id = $2', [
    businessId,
    id,
  ]);
  return (result.rowCount ?? 0) > 0;
}