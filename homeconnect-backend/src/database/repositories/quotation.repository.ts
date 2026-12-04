import { db, type Db } from '../pool';
import type { QuotationInput } from '../../validators/quotation.validators';

export type QuotationStatus = 'submitted' | 'accepted' | 'rejected' | 'withdrawn';

export interface QuotationDto {
  id: string;
  requestId: string;
  businessId: string;
  status: QuotationStatus;
  labourKobo: number;
  materialsKobo: number;
  transportKobo: number;
  otherKobo: number;
  otherDescription: string | null;
  totalKobo: number;
  durationDays: number;
  proposedStartDate: string;
  validUntil: string;
  notes: string | null;
  terms: string | null;
  /** A submitted quotation whose validity date has passed. It can no longer be accepted. */
  expired: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface QuotationWithBusinessDto extends QuotationDto {
  businessName: string;
  logoUrl: string | null;
  verificationStatus: string;
  yearsExperience: number;
  ratingAvg: number | null;
  ratingCount: number;
  completedJobs: number;
  badges: string[];
}

export interface BusinessQuotationListItem extends QuotationDto {
  requestTitle: string;
  serviceName: string;
  requestStatus: string;
}

const QUOTATION_COLUMNS = `
  q.id, q.request_id AS "requestId", q.business_id AS "businessId", q.status,
  q.labour_kobo::float8 AS "labourKobo", q.materials_kobo::float8 AS "materialsKobo",
  q.transport_kobo::float8 AS "transportKobo", q.other_kobo::float8 AS "otherKobo",
  q.other_description AS "otherDescription", q.total_kobo::float8 AS "totalKobo",
  q.duration_days AS "durationDays", q.proposed_start_date::text AS "proposedStartDate",
  q.valid_until::text AS "validUntil", q.notes, q.terms,
  (q.status = 'submitted' AND q.valid_until < (NOW() AT TIME ZONE 'Africa/Lagos')::date) AS expired,
  q.created_at AS "createdAt", q.updated_at AS "updatedAt"`;

export async function findById(id: string, d: Db = db): Promise<QuotationDto | null> {
  const result = await d.query<QuotationDto>(`SELECT ${QUOTATION_COLUMNS} FROM quotations q WHERE q.id = $1`, [id]);
  return result.rows[0] ?? null;
}

/** Locks the row. Only call inside a transaction. */
export async function lockById(id: string, d: Db): Promise<QuotationDto | null> {
  const result = await d.query<QuotationDto>(`SELECT ${QUOTATION_COLUMNS} FROM quotations q WHERE q.id = $1 FOR UPDATE`, [id]);
  return result.rows[0] ?? null;
}

export async function findForBusiness(requestId: string, businessId: string, d: Db = db): Promise<QuotationDto | null> {
  const result = await d.query<QuotationDto>(
    `SELECT ${QUOTATION_COLUMNS} FROM quotations q WHERE q.request_id = $1 AND q.business_id = $2`,
    [requestId, businessId],
  );
  return result.rows[0] ?? null;
}

/**
 * Creates the quotation, or revises it while it is still "submitted" (or was withdrawn).
 * Returns null when a decided (accepted / rejected) quotation blocks the change.
 */
export async function upsertQuotation(
  requestId: string,
  businessId: string,
  total: number,
  q: QuotationInput,
  d: Db = db,
): Promise<string | null> {
  const result = await d.query<{ id: string }>(
    `INSERT INTO quotations
       (request_id, business_id, labour_kobo, materials_kobo, transport_kobo, other_kobo, other_description,
        total_kobo, duration_days, proposed_start_date, valid_until, notes, terms)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::date, $11::date, $12, $13)
     ON CONFLICT (request_id, business_id) DO UPDATE SET
       labour_kobo = EXCLUDED.labour_kobo, materials_kobo = EXCLUDED.materials_kobo,
       transport_kobo = EXCLUDED.transport_kobo, other_kobo = EXCLUDED.other_kobo,
       other_description = EXCLUDED.other_description, total_kobo = EXCLUDED.total_kobo,
       duration_days = EXCLUDED.duration_days, proposed_start_date = EXCLUDED.proposed_start_date,
       valid_until = EXCLUDED.valid_until, notes = EXCLUDED.notes, terms = EXCLUDED.terms,
       status = 'submitted', updated_at = NOW()
     WHERE quotations.status IN ('submitted', 'withdrawn')
     RETURNING id`,
    [
      requestId, businessId, q.labourKobo, q.materialsKobo, q.transportKobo, q.otherKobo,
      q.otherDescription ? q.otherDescription : null, total, q.durationDays, q.proposedStartDate, q.validUntil,
      q.notes ? q.notes : null, q.terms ? q.terms : null,
    ],
  );
  return result.rows[0]?.id ?? null;
}

export async function setStatus(id: string, status: QuotationStatus, d: Db = db): Promise<void> {
  await d.query('UPDATE quotations SET status = $2, updated_at = NOW() WHERE id = $1', [id, status]);
}

/** When one quotation wins, the other open ones are closed. */
export async function rejectOthers(requestId: string, acceptedId: string, d: Db = db): Promise<void> {
  await d.query(
    `UPDATE quotations SET status = 'rejected', updated_at = NOW()
     WHERE request_id = $1 AND id <> $2 AND status = 'submitted'`,
    [requestId, acceptedId],
  );
}

export async function rejectAllOpen(requestId: string, d: Db = db): Promise<void> {
  await d.query(
    `UPDATE quotations SET status = 'rejected', updated_at = NOW() WHERE request_id = $1 AND status = 'submitted'`,
    [requestId],
  );
}

/** Everything the customer compares. Withdrawn quotations are hidden. */
export async function listForCustomerRequest(requestId: string, d: Db = db): Promise<QuotationWithBusinessDto[]> {
  const result = await d.query<QuotationWithBusinessDto>(
    `SELECT ${QUOTATION_COLUMNS},
            b.business_name AS "businessName", b.logo_url AS "logoUrl", b.verification_status AS "verificationStatus",
            b.years_experience AS "yearsExperience", b.rating_avg::float8 AS "ratingAvg",
            b.rating_count AS "ratingCount", b.completed_jobs AS "completedJobs",
            (SELECT COALESCE(json_agg(bb.badge), '[]'::json) FROM business_badges bb WHERE bb.business_id = b.id) AS badges
     FROM quotations q
     JOIN businesses b ON b.id = q.business_id
     WHERE q.request_id = $1 AND q.status <> 'withdrawn'
     ORDER BY q.total_kobo ASC, q.created_at ASC`,
    [requestId],
  );
  return result.rows;
}

export async function listForBusiness(businessId: string, d: Db = db): Promise<BusinessQuotationListItem[]> {
  const result = await d.query<BusinessQuotationListItem>(
    `SELECT ${QUOTATION_COLUMNS}, r.title AS "requestTitle", s.name AS "serviceName", r.status AS "requestStatus"
     FROM quotations q
     JOIN service_requests r ON r.id = q.request_id
     JOIN services s ON s.id = r.service_id
     WHERE q.business_id = $1
     ORDER BY q.updated_at DESC`,
    [businessId],
  );
  return result.rows;
}