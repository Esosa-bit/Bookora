import { db, type Db } from '../pool';

export type RequestStatus = 'open' | 'booked' | 'cancelled';
export type PreferredTime = 'morning' | 'afternoon' | 'evening' | 'flexible';

export interface RequestFields {
  customerId: string;
  serviceId: number;
  title: string;
  description: string;
  addressId: string;
  stateId: number;
  lgaId: number;
  neighbourhood: string;
  streetAddress: string;
  landmark: string | null;
  preferredDate: string | null;
  preferredTime: PreferredTime;
  budgetMinKobo: number | null;
  budgetMaxKobo: number | null;
  budgetFlexible: boolean;
  isEmergency: boolean;
  targetBusinessId: string | null;
}

export interface RequestSummaryDto {
  id: string;
  title: string;
  status: RequestStatus;
  isEmergency: boolean;
  createdAt: Date;
  serviceName: string;
  categoryName: string;
  stateName: string;
  lgaName: string;
  neighbourhood: string;
  quotationCount: number;
  recipientCount: number;
  bookingId: string | null;
}

export interface RequestDetailDto extends RequestSummaryDto {
  description: string;
  serviceId: number;
  preferredDate: string | null;
  preferredTime: PreferredTime;
  budgetMinKobo: number | null;
  budgetMaxKobo: number | null;
  budgetFlexible: boolean;
  streetAddress: string;
  landmark: string | null;
  targetBusinessId: string | null;
}

export interface MediaRow {
  id: string;
  kind: 'image' | 'video';
  mimeType: string;
  sizeBytes: number;
  storagePublicId: string;
  storageFormat: string;
  createdAt: Date;
}

const REQUEST_SELECT = `
  SELECT r.id, r.title, r.status, r.is_emergency AS "isEmergency", r.created_at AS "createdAt",
         s.name AS "serviceName", c.name AS "categoryName", st.name AS "stateName", l.name AS "lgaName",
         r.neighbourhood,
         (SELECT COUNT(*)::int FROM quotations q WHERE q.request_id = r.id AND q.status IN ('submitted', 'accepted')) AS "quotationCount",
         (SELECT COUNT(*)::int FROM service_request_recipients x WHERE x.request_id = r.id) AS "recipientCount",
         (SELECT bk.id FROM bookings bk WHERE bk.request_id = r.id) AS "bookingId",
         r.description, r.service_id AS "serviceId", r.preferred_date::text AS "preferredDate",
         r.preferred_time AS "preferredTime", r.budget_min_kobo::float8 AS "budgetMinKobo",
         r.budget_max_kobo::float8 AS "budgetMaxKobo", r.budget_flexible AS "budgetFlexible",
         r.street_address AS "streetAddress", r.landmark, r.target_business_id AS "targetBusinessId"
  FROM service_requests r
  JOIN services s ON s.id = r.service_id
  JOIN service_categories c ON c.id = s.category_id
  JOIN states st ON st.id = r.state_id
  JOIN lgas l ON l.id = r.lga_id`;

export async function insertRequest(f: RequestFields, d: Db = db): Promise<string> {
  const result = await d.query<{ id: string }>(
    `INSERT INTO service_requests
       (customer_id, service_id, title, description, address_id, state_id, lga_id, neighbourhood, street_address,
        landmark, preferred_date, preferred_time, budget_min_kobo, budget_max_kobo, budget_flexible,
        is_emergency, target_business_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::date, $12, $13, $14, $15, $16, $17)
     RETURNING id`,
    [
      f.customerId, f.serviceId, f.title, f.description, f.addressId, f.stateId, f.lgaId, f.neighbourhood,
      f.streetAddress, f.landmark, f.preferredDate, f.preferredTime, f.budgetMinKobo, f.budgetMaxKobo,
      f.budgetFlexible, f.isEmergency, f.targetBusinessId,
    ],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Request insert returned no row');
  return row.id;
}

export async function listCustomerRequests(customerId: string, d: Db = db): Promise<RequestSummaryDto[]> {
  const result = await d.query<RequestSummaryDto>(`${REQUEST_SELECT} WHERE r.customer_id = $1 ORDER BY r.created_at DESC`, [
    customerId,
  ]);
  return result.rows;
}

export async function findCustomerRequest(customerId: string, id: string, d: Db = db): Promise<RequestDetailDto | null> {
  const result = await d.query<RequestDetailDto>(`${REQUEST_SELECT} WHERE r.id = $1 AND r.customer_id = $2`, [id, customerId]);
  return result.rows[0] ?? null;
}

/** Locks the request row. Only call inside a transaction. */
export async function lockRequest(
  id: string,
  d: Db,
): Promise<{ id: string; customerId: string; status: RequestStatus } | null> {
  const result = await d.query<{ id: string; customerId: string; status: RequestStatus }>(
    'SELECT id, customer_id AS "customerId", status FROM service_requests WHERE id = $1 FOR UPDATE',
    [id],
  );
  return result.rows[0] ?? null;
}

export async function setRequestStatus(id: string, status: RequestStatus, d: Db = db): Promise<void> {
  await d.query('UPDATE service_requests SET status = $2, updated_at = NOW() WHERE id = $1', [id, status]);
}

// ---------- Routing ----------

/**
 * Sends the request to matching businesses (max `limit`): they offer this exact service, cover the location,
 * and accept emergencies when needed. Returns how many received it.
 */
export async function insertMatchingRecipients(
  p: {
    requestId: string;
    serviceId: number;
    stateId: number;
    lgaId: number;
    emergency: boolean;
    targetBusinessId: string | null;
    limit: number;
  },
  d: Db = db,
): Promise<number> {
  const result = await d.query(
    `INSERT INTO service_request_recipients (request_id, business_id)
     SELECT $1::uuid, b.id
     FROM businesses b
     JOIN users u ON u.id = b.user_id AND u.status = 'active'
     WHERE EXISTS (SELECT 1 FROM business_services bs
                   WHERE bs.business_id = b.id AND bs.service_id = $2::int AND bs.is_active)
       AND EXISTS (SELECT 1 FROM business_coverage_areas c
                   WHERE c.business_id = b.id AND c.state_id = $3::int AND (c.lga_id IS NULL OR c.lga_id = $4::int))
       AND (NOT $5::boolean OR b.accepts_emergency)
       AND ($6::uuid IS NULL OR b.id = $6::uuid)
     ORDER BY (b.lga_id = $4::int) DESC, (b.verification_status = 'verified') DESC, b.years_experience DESC, b.id
     LIMIT $7::int`,
    [p.requestId, p.serviceId, p.stateId, p.lgaId, p.emergency, p.targetBusinessId, p.limit],
  );
  return result.rowCount ?? 0;
}

export async function findRecipient(
  requestId: string,
  businessId: string,
  d: Db = db,
): Promise<{ status: 'new' | 'declined' | 'quoted' } | null> {
  const result = await d.query<{ status: 'new' | 'declined' | 'quoted' }>(
    'SELECT status FROM service_request_recipients WHERE request_id = $1 AND business_id = $2',
    [requestId, businessId],
  );
  return result.rows[0] ?? null;
}

export async function setRecipientStatus(
  requestId: string,
  businessId: string,
  status: 'new' | 'declined' | 'quoted',
  reason: string | null,
  d: Db = db,
): Promise<void> {
  await d.query(
    `UPDATE service_request_recipients SET status = $3, decline_reason = $4
     WHERE request_id = $1 AND business_id = $2`,
    [requestId, businessId, status, reason],
  );
}

// ---------- Media ----------

export async function listMedia(requestId: string, d: Db = db): Promise<MediaRow[]> {
  const result = await d.query<MediaRow>(
    `SELECT id, kind, mime_type AS "mimeType", size_bytes AS "sizeBytes",
            storage_public_id AS "storagePublicId", storage_format AS "storageFormat", created_at AS "createdAt"
     FROM service_request_media WHERE request_id = $1 ORDER BY created_at`,
    [requestId],
  );
  return result.rows;
}

export async function countMediaByKind(requestId: string, d: Db = db): Promise<{ image: number; video: number }> {
  const result = await d.query<{ kind: 'image' | 'video'; count: number }>(
    'SELECT kind, COUNT(*)::int AS count FROM service_request_media WHERE request_id = $1 GROUP BY kind',
    [requestId],
  );
  const counts = { image: 0, video: 0 };
  for (const row of result.rows) counts[row.kind] = row.count;
  return counts;
}

export async function insertMedia(
  m: { requestId: string; kind: 'image' | 'video'; mimeType: string; sizeBytes: number; publicId: string; format: string },
  d: Db = db,
): Promise<void> {
  await d.query(
    `INSERT INTO service_request_media (request_id, kind, mime_type, size_bytes, storage_public_id, storage_format)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [m.requestId, m.kind, m.mimeType, m.sizeBytes, m.publicId, m.format],
  );
}

export async function findMedia(requestId: string, mediaId: string, d: Db = db): Promise<MediaRow | null> {
  const result = await d.query<MediaRow>(
    `SELECT id, kind, mime_type AS "mimeType", size_bytes AS "sizeBytes",
            storage_public_id AS "storagePublicId", storage_format AS "storageFormat", created_at AS "createdAt"
     FROM service_request_media WHERE request_id = $1 AND id = $2`,
    [requestId, mediaId],
  );
  return result.rows[0] ?? null;
}

export async function deleteMedia(id: string, d: Db = db): Promise<void> {
  await d.query('DELETE FROM service_request_media WHERE id = $1', [id]);
}

// ---------- Business side ----------

export interface BusinessRequestDto {
  id: string;
  title: string;
  description: string;
  requestStatus: RequestStatus;
  isEmergency: boolean;
  createdAt: Date;
  serviceName: string;
  categoryName: string;
  stateName: string;
  lgaName: string;
  neighbourhood: string;
  preferredDate: string | null;
  preferredTime: PreferredTime;
  budgetMinKobo: number | null;
  budgetMaxKobo: number | null;
  budgetFlexible: boolean;
  customerFirstName: string;
  myStatus: 'new' | 'declined' | 'quoted';
  quotationId: string | null;
  quotationStatus: string | null;
  quotationTotalKobo: number | null;
  bookingId: string | null;
  // Revealed only once THIS business has a booking for the request:
  streetAddress: string | null;
  landmark: string | null;
}

const BUSINESS_REQUEST_SELECT = `
  SELECT r.id, r.title, r.description, r.status AS "requestStatus", r.is_emergency AS "isEmergency",
         r.created_at AS "createdAt", s.name AS "serviceName", c.name AS "categoryName",
         st.name AS "stateName", l.name AS "lgaName", r.neighbourhood,
         r.preferred_date::text AS "preferredDate", r.preferred_time AS "preferredTime",
         r.budget_min_kobo::float8 AS "budgetMinKobo", r.budget_max_kobo::float8 AS "budgetMaxKobo",
         r.budget_flexible AS "budgetFlexible", split_part(cu.full_name, ' ', 1) AS "customerFirstName",
         rec.status AS "myStatus", q.id AS "quotationId", q.status AS "quotationStatus",
         q.total_kobo::float8 AS "quotationTotalKobo", bk.id AS "bookingId",
         CASE WHEN bk.id IS NOT NULL THEN r.street_address END AS "streetAddress",
         CASE WHEN bk.id IS NOT NULL THEN r.landmark END AS "landmark"
  FROM service_request_recipients rec
  JOIN service_requests r ON r.id = rec.request_id
  JOIN users cu ON cu.id = r.customer_id
  JOIN services s ON s.id = r.service_id
  JOIN service_categories c ON c.id = s.category_id
  JOIN states st ON st.id = r.state_id
  JOIN lgas l ON l.id = r.lga_id
  LEFT JOIN quotations q ON q.request_id = r.id AND q.business_id = rec.business_id
  LEFT JOIN bookings bk ON bk.request_id = r.id AND bk.business_id = rec.business_id`;

export async function listBusinessRequests(businessId: string, d: Db = db): Promise<BusinessRequestDto[]> {
  const result = await d.query<BusinessRequestDto>(
    `${BUSINESS_REQUEST_SELECT} WHERE rec.business_id = $1 ORDER BY r.created_at DESC`,
    [businessId],
  );
  return result.rows;
}

export async function findBusinessRequest(
  businessId: string,
  requestId: string,
  d: Db = db,
): Promise<BusinessRequestDto | null> {
  const result = await d.query<BusinessRequestDto>(
    `${BUSINESS_REQUEST_SELECT} WHERE rec.business_id = $1 AND r.id = $2`,
    [businessId, requestId],
  );
  return result.rows[0] ?? null;
}