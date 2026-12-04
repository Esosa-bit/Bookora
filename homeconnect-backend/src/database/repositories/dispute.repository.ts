import { db, type Db } from '../pool';

export type DisputeStatus = 'open' | 'under_review' | 'resolved';
export type Outcome = 'customer_favoured' | 'business_favoured' | 'shared' | 'no_action';

export interface DisputeSummaryDto {
  id: string;
  bookingId: string;
  bookingTitle: string;
  category: string;
  status: DisputeStatus;
  openerRole: 'customer' | 'business';
  outcome: Outcome | null;
  businessName: string;
  customerName: string;
  createdAt: Date;
}

export interface DisputeDetail extends DisputeSummaryDto {
  description: string;
  resolution: string | null;
  resolvedAt: Date | null;
  assignedToName: string | null;
  customerId: string;
  businessId: string;
  businessUserId: string;
}

export interface DisputeMessageDto {
  id: number;
  authorId: string;
  authorName: string;
  authorRole: 'customer' | 'business' | 'admin';
  body: string;
  createdAt: Date;
}

export interface EvidenceDto {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedByName: string;
  createdAt: Date;
}

export interface EvidenceWithStorage extends EvidenceDto {
  storagePublicId: string;
  storageFormat: string;
}

const SUMMARY_SELECT = `
  SELECT dp.id, dp.booking_id AS "bookingId", q.title AS "bookingTitle", dp.category, dp.status,
         dp.opener_role AS "openerRole", dp.outcome, bz.business_name AS "businessName",
         cu.full_name AS "customerName", dp.created_at AS "createdAt"
  FROM disputes dp
  JOIN bookings bk ON bk.id = dp.booking_id
  JOIN service_requests q ON q.id = bk.request_id
  JOIN businesses bz ON bz.id = bk.business_id
  JOIN users cu ON cu.id = bk.customer_id`;

export async function insertDispute(
  p: { bookingId: string; openedBy: string; openerRole: 'customer' | 'business'; category: string; description: string },
  d: Db = db,
): Promise<string> {
  const result = await d.query<{ id: string }>(
    'INSERT INTO disputes (booking_id, opened_by, opener_role, category, description) VALUES ($1, $2, $3, $4, $5) RETURNING id',
    [p.bookingId, p.openedBy, p.openerRole, p.category, p.description],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Dispute insert returned no row');
  return row.id;
}

export async function findDetail(id: string, d: Db = db): Promise<DisputeDetail | null> {
  const result = await d.query<DisputeDetail>(
    `SELECT dp.id, dp.booking_id AS "bookingId", q.title AS "bookingTitle", dp.category, dp.status,
            dp.opener_role AS "openerRole", dp.outcome, bz.business_name AS "businessName",
            cu.full_name AS "customerName", dp.created_at AS "createdAt", dp.description, dp.resolution,
            dp.resolved_at AS "resolvedAt", au.full_name AS "assignedToName",
            bk.customer_id AS "customerId", bk.business_id AS "businessId", bz.user_id AS "businessUserId"
     FROM disputes dp
     JOIN bookings bk ON bk.id = dp.booking_id
     JOIN service_requests q ON q.id = bk.request_id
     JOIN businesses bz ON bz.id = bk.business_id
     JOIN users cu ON cu.id = bk.customer_id
     LEFT JOIN users au ON au.id = dp.assigned_to
     WHERE dp.id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function listForUser(userId: string, role: 'customer' | 'business', d: Db = db): Promise<DisputeSummaryDto[]> {
  const result = await d.query<DisputeSummaryDto>(
    `${SUMMARY_SELECT}
     WHERE (($2::text = 'customer' AND bk.customer_id = $1) OR ($2::text = 'business' AND bz.user_id = $1))
     ORDER BY dp.created_at DESC`,
    [userId, role],
  );
  return result.rows;
}

export async function listForAdmin(status: string | null, limit: number, offset: number, d: Db = db): Promise<(DisputeSummaryDto & { total: number })[]> {
  const result = await d.query<DisputeSummaryDto & { total: number }>(
    `SELECT s.*, COUNT(*) OVER()::int AS total FROM (${SUMMARY_SELECT}) s
     WHERE ($1::text IS NULL OR s.status = $1::text)
     ORDER BY CASE s.status WHEN 'open' THEN 0 WHEN 'under_review' THEN 1 ELSE 2 END, s."createdAt" DESC
     LIMIT $2::int OFFSET $3::int`,
    [status, limit, offset],
  );
  return result.rows;
}

export async function listMessages(disputeId: string, d: Db = db): Promise<DisputeMessageDto[]> {
  const result = await d.query<DisputeMessageDto>(
    `SELECT m.id::float8 AS id, m.author_id AS "authorId",
            CASE WHEN m.author_role = 'admin' THEN 'Bookora team' ELSE u.full_name END AS "authorName",
            m.author_role AS "authorRole", m.body, m.created_at AS "createdAt"
     FROM dispute_messages m JOIN users u ON u.id = m.author_id
     WHERE m.dispute_id = $1 ORDER BY m.id`,
    [disputeId],
  );
  return result.rows;
}

export async function insertMessage(disputeId: string, authorId: string, role: 'customer' | 'business' | 'admin', body: string, d: Db = db): Promise<void> {
  await d.query('INSERT INTO dispute_messages (dispute_id, author_id, author_role, body) VALUES ($1, $2, $3, $4)', [disputeId, authorId, role, body]);
  await d.query('UPDATE disputes SET updated_at = NOW() WHERE id = $1', [disputeId]);
}

export async function listEvidence(disputeId: string, d: Db = db): Promise<EvidenceDto[]> {
  const result = await d.query<EvidenceDto>(
    `SELECT e.id, e.original_name AS "originalName", e.mime_type AS "mimeType", e.size_bytes AS "sizeBytes",
            u.full_name AS "uploadedByName", e.created_at AS "createdAt"
     FROM dispute_evidence e JOIN users u ON u.id = e.uploaded_by
     WHERE e.dispute_id = $1 ORDER BY e.created_at`,
    [disputeId],
  );
  return result.rows;
}

export async function countEvidence(disputeId: string, d: Db = db): Promise<number> {
  const result = await d.query<{ count: number }>('SELECT COUNT(*)::int AS count FROM dispute_evidence WHERE dispute_id = $1', [disputeId]);
  return result.rows[0]?.count ?? 0;
}

export async function insertEvidence(
  e: { disputeId: string; uploadedBy: string; originalName: string; mimeType: string; sizeBytes: number; publicId: string; format: string },
  d: Db = db,
): Promise<void> {
  await d.query(
    `INSERT INTO dispute_evidence (dispute_id, uploaded_by, original_name, mime_type, size_bytes, storage_public_id, storage_format)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [e.disputeId, e.uploadedBy, e.originalName, e.mimeType, e.sizeBytes, e.publicId, e.format],
  );
}

export async function findEvidence(disputeId: string, evidenceId: string, d: Db = db): Promise<EvidenceWithStorage | null> {
  const result = await d.query<EvidenceWithStorage>(
    `SELECT e.id, e.original_name AS "originalName", e.mime_type AS "mimeType", e.size_bytes AS "sizeBytes",
            u.full_name AS "uploadedByName", e.created_at AS "createdAt",
            e.storage_public_id AS "storagePublicId", e.storage_format AS "storageFormat"
     FROM dispute_evidence e JOIN users u ON u.id = e.uploaded_by
     WHERE e.dispute_id = $1 AND e.id = $2`,
    [disputeId, evidenceId],
  );
  return result.rows[0] ?? null;
}

/** An admin takes the dispute. Returns false if it was already resolved. */
export async function assign(id: string, adminId: string, d: Db = db): Promise<boolean> {
  const result = await d.query(
    `UPDATE disputes SET status = 'under_review', assigned_to = $2, updated_at = NOW()
     WHERE id = $1 AND status IN ('open', 'under_review')`,
    [id, adminId],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function resolve(id: string, adminId: string, outcome: Outcome, resolution: string, d: Db = db): Promise<boolean> {
  const result = await d.query(
    `UPDATE disputes
     SET status = 'resolved', outcome = $3, resolution = $4, resolved_by = $2, resolved_at = NOW(), updated_at = NOW()
     WHERE id = $1 AND status IN ('open', 'under_review')`,
    [id, adminId, outcome, resolution],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function listActiveAdminIds(d: Db = db): Promise<string[]> {
  const result = await d.query<{ id: string }>("SELECT id FROM users WHERE role = 'admin' AND status = 'active'");
  return result.rows.map((row) => row.id);
}