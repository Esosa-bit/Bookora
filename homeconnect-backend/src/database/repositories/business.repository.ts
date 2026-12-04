import { db, type Db } from '../pool';
import type { Area, CoverageScope } from '../../utils/coverage';

export type VerificationStatus = 'not_submitted' | 'pending' | 'verified' | 'rejected' | 'suspended';
export type BusinessType = 'individual' | 'registered_company';

export interface BusinessDto {
  id: string;
  userId: string;
  businessName: string;
  businessType: BusinessType;
  description: string | null;
  yearsExperience: number;
  contactPhone: string;
  contactEmail: string | null;
  logoUrl: string | null;
  galleryUrls: string[];
  stateId: number;
  stateName: string;
  lgaId: number;
  lgaName: string;
  neighbourhood: string;
  address: string;
  coverageScope: CoverageScope;
  callOutFeeKobo: number | null;
  transportFeeKobo: number | null;
  verificationStatus: VerificationStatus;
  createdAt: Date;
    acceptsEmergency: boolean;
  ratingAvg: number | null;
  ratingCount: number;
  completedJobs: number;
}

export interface CoverageAreaDto {
  stateId: number;
  stateName: string;
  lgaId: number | null;
  lgaName: string | null;
}

export interface BadgeDto {
  badge: string;
  awardedAt: Date;
}

// BIGINT comes back from pg as text, so fees are cast to float8 (safe far beyond any naira fee).
const BUSINESS_SELECT = `
  SELECT b.id, b.user_id AS "userId", b.business_name AS "businessName", b.business_type AS "businessType",
         b.description, b.years_experience AS "yearsExperience", b.contact_phone AS "contactPhone",
         b.contact_email AS "contactEmail", b.logo_url AS "logoUrl",
         b.state_id AS "stateId", s.name AS "stateName", b.lga_id AS "lgaId", l.name AS "lgaName",
         b.neighbourhood, b.address, b.coverage_scope AS "coverageScope",
         b.call_out_fee_kobo::float8 AS "callOutFeeKobo", b.transport_fee_kobo::float8 AS "transportFeeKobo",
                  b.verification_status AS "verificationStatus", b.created_at AS "createdAt",
         b.accepts_emergency AS "acceptsEmergency", b.rating_avg::float8 AS "ratingAvg",
         b.rating_count AS "ratingCount", b.completed_jobs AS "completedJobs"
  FROM businesses b
  JOIN users u ON u.id = b.user_id
  JOIN states s ON s.id = b.state_id
  JOIN lgas l ON l.id = b.lga_id`;

export async function findByUserId(userId: string, d: Db = db): Promise<BusinessDto | null> {
  const result = await d.query<BusinessDto>(`${BUSINESS_SELECT} WHERE b.user_id = $1`, [userId]);
  return result.rows[0] ?? null;
}

export async function findById(id: string, d: Db = db): Promise<BusinessDto | null> {
  const result = await d.query<BusinessDto>(`${BUSINESS_SELECT} WHERE b.id = $1`, [id]);
  return result.rows[0] ?? null;
}

/** For public pages: suspended accounts are hidden. */
export async function findActiveById(id: string, d: Db = db): Promise<BusinessDto | null> {
  const result = await d.query<BusinessDto>(`${BUSINESS_SELECT} WHERE b.id = $1 AND u.status = 'active'`, [id]);
  return result.rows[0] ?? null;
}

export async function createBusiness(
  input: {
    userId: string;
    businessName: string;
    businessType: BusinessType;
    stateId: number;
    lgaId: number;
    neighbourhood: string;
    address: string;
    contactPhone: string;
    contactEmail: string;
  },
  d: Db = db,
): Promise<string> {
  const result = await d.query<{ id: string }>(
    `INSERT INTO businesses
       (user_id, business_name, business_type, state_id, lga_id, neighbourhood, address, contact_phone, contact_email)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id`,
    [
      input.userId,
      input.businessName,
      input.businessType,
      input.stateId,
      input.lgaId,
      input.neighbourhood,
      input.address,
      input.contactPhone,
      input.contactEmail,
    ],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Business insert returned no row');
  return row.id;
}

export interface BusinessUpdate {
  businessName: string;
  businessType: BusinessType;
  description: string | null;
  yearsExperience: number;
  contactPhone: string;
  contactEmail: string | null;
  stateId: number;
  lgaId: number;
  neighbourhood: string;
  address: string;
}

export async function updateBusiness(id: string, u: BusinessUpdate, d: Db = db): Promise<void> {
  await d.query(
    `UPDATE businesses
     SET business_name = $2, business_type = $3, description = $4, years_experience = $5,
         contact_phone = $6, contact_email = $7, state_id = $8, lga_id = $9,
         neighbourhood = $10, address = $11, updated_at = NOW()
     WHERE id = $1`,
    [
      id,
      u.businessName,
      u.businessType,
      u.description,
      u.yearsExperience,
      u.contactPhone,
      u.contactEmail,
      u.stateId,
      u.lgaId,
      u.neighbourhood,
      u.address,
    ],
  );
}

export async function updateCoverageSettings(
  id: string,
  scope: CoverageScope,
  callOutFeeKobo: number | null,
  transportFeeKobo: number | null,
  d: Db = db,
): Promise<void> {
  await d.query(
    `UPDATE businesses
     SET coverage_scope = $2, call_out_fee_kobo = $3, transport_fee_kobo = $4, updated_at = NOW()
     WHERE id = $1`,
    [id, scope, callOutFeeKobo, transportFeeKobo],
  );
}

export async function resetCoverageScope(id: string, d: Db = db): Promise<void> {
  await d.query("UPDATE businesses SET coverage_scope = 'local', updated_at = NOW() WHERE id = $1", [id]);
}

export async function setVerificationStatus(id: string, status: VerificationStatus, d: Db = db): Promise<void> {
  await d.query('UPDATE businesses SET verification_status = $2, updated_at = NOW() WHERE id = $1', [id, status]);
}

export async function setLogo(id: string, url: string, publicId: string, d: Db = db): Promise<void> {
  await d.query('UPDATE businesses SET logo_url = $2, logo_public_id = $3, updated_at = NOW() WHERE id = $1', [
    id,
    url,
    publicId,
  ]);
}

export async function getLogoPublicId(id: string, d: Db = db): Promise<string | null> {
  const result = await d.query<{ publicId: string | null }>(
    'SELECT logo_public_id AS "publicId" FROM businesses WHERE id = $1',
    [id],
  );
  return result.rows[0]?.publicId ?? null;
}

export async function getCoverage(businessId: string, d: Db = db): Promise<CoverageAreaDto[]> {
  const result = await d.query<CoverageAreaDto>(
    `SELECT c.state_id AS "stateId", s.name AS "stateName", c.lga_id AS "lgaId", l.name AS "lgaName"
     FROM business_coverage_areas c
     JOIN states s ON s.id = c.state_id
     LEFT JOIN lgas l ON l.id = c.lga_id
     WHERE c.business_id = $1
     ORDER BY s.name, l.name NULLS FIRST`,
    [businessId],
  );
  return result.rows;
}

export async function replaceCoverage(businessId: string, areas: Area[], d: Db = db): Promise<void> {
  await d.query('DELETE FROM business_coverage_areas WHERE business_id = $1', [businessId]);
  if (areas.length === 0) return;
  await d.query(
    `INSERT INTO business_coverage_areas (business_id, state_id, lga_id)
     SELECT $1::uuid, t.state_id, t.lga_id
     FROM unnest($2::int[], $3::int[]) AS t(state_id, lga_id)`,
    [businessId, areas.map((a) => a.stateId), areas.map((a) => a.lgaId)],
  );
}

export async function listBadges(businessId: string, d: Db = db): Promise<BadgeDto[]> {
  const result = await d.query<BadgeDto>(
    'SELECT badge, awarded_at AS "awardedAt" FROM business_badges WHERE business_id = $1 ORDER BY awarded_at',
    [businessId],
  );
  return result.rows;
}