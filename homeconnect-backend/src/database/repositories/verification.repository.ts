import { db, type Db } from '../pool';
import type { DocType } from '../../validators/verification.validators';

export type RequestStatus = 'draft' | 'pending' | 'approved' | 'rejected';

export interface RequestDto {
  id: string;
  businessId: string;
  status: RequestStatus;
  note: string | null;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  reviewNotes: string | null;
  createdAt: Date;
}

/** What the browser may see about a document. No storage ids. */
export interface DocumentDto {
  id: string;
  docType: DocType;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date;
}

/** Internal only: includes the private storage reference. */
export interface DocumentWithStorage extends DocumentDto {
  businessId: string;
  requestId: string;
  storagePublicId: string;
  storageFormat: string;
}

export interface RequestSummaryDto {
  id: string;
  status: RequestStatus;
  submittedAt: Date | null;
  businessId: string;
  businessName: string;
  businessType: string;
  stateName: string;
  ownerName: string;
  ownerEmail: string;
  documentCount: number;
}

const REQUEST_COLUMNS = `id, business_id AS "businessId", status, note, submitted_at AS "submittedAt",
  reviewed_at AS "reviewedAt", review_notes AS "reviewNotes", created_at AS "createdAt"`;

const DOCUMENT_COLUMNS = `id, doc_type AS "docType", original_name AS "originalName", mime_type AS "mimeType",
  size_bytes AS "sizeBytes", created_at AS "createdAt"`;

export async function findOpenRequest(businessId: string, d: Db = db): Promise<RequestDto | null> {
  const result = await d.query<RequestDto>(
    `SELECT ${REQUEST_COLUMNS} FROM verification_requests
     WHERE business_id = $1 AND status IN ('draft', 'pending')`,
    [businessId],
  );
  return result.rows[0] ?? null;
}

export async function findLatestRequest(businessId: string, d: Db = db): Promise<RequestDto | null> {
  const result = await d.query<RequestDto>(
    `SELECT ${REQUEST_COLUMNS} FROM verification_requests
     WHERE business_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [businessId],
  );
  return result.rows[0] ?? null;
}

export async function findRequestById(id: string, d: Db = db, lock = false): Promise<RequestDto | null> {
  // `lock` is a boolean flag from our own code, never user input.
  const result = await d.query<RequestDto>(
    `SELECT ${REQUEST_COLUMNS} FROM verification_requests WHERE id = $1${lock ? ' FOR UPDATE' : ''}`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function createDraft(businessId: string, d: Db = db): Promise<RequestDto> {
  const result = await d.query<RequestDto>(
    `INSERT INTO verification_requests (business_id) VALUES ($1) RETURNING ${REQUEST_COLUMNS}`,
    [businessId],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Verification request insert returned no row');
  return row;
}

export async function markSubmitted(id: string, note: string | null, d: Db = db): Promise<void> {
  await d.query(
    `UPDATE verification_requests SET status = 'pending', submitted_at = NOW(), note = $2
     WHERE id = $1 AND status = 'draft'`,
    [id, note],
  );
}

export async function setReviewed(
  id: string,
  status: 'approved' | 'rejected',
  reviewerId: string,
  notes: string | null,
  d: Db = db,
): Promise<void> {
  await d.query(
    `UPDATE verification_requests
     SET status = $2, reviewed_by = $3, reviewed_at = NOW(), review_notes = $4
     WHERE id = $1`,
    [id, status, reviewerId, notes],
  );
}

// ---------- Documents ----------

export async function listDocuments(requestId: string, d: Db = db): Promise<DocumentDto[]> {
  const result = await d.query<DocumentDto>(
    `SELECT ${DOCUMENT_COLUMNS} FROM verification_documents WHERE request_id = $1 ORDER BY created_at`,
    [requestId],
  );
  return result.rows;
}

export async function countDocuments(requestId: string, d: Db = db): Promise<number> {
  const result = await d.query<{ count: number }>(
    'SELECT COUNT(*)::int AS count FROM verification_documents WHERE request_id = $1',
    [requestId],
  );
  return result.rows[0]?.count ?? 0;
}

export async function insertDocument(
  input: {
    requestId: string;
    businessId: string;
    docType: DocType;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    storagePublicId: string;
    storageFormat: string;
  },
  d: Db = db,
): Promise<void> {
  await d.query(
    `INSERT INTO verification_documents
       (request_id, business_id, doc_type, original_name, mime_type, size_bytes, storage_public_id, storage_format)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      input.requestId,
      input.businessId,
      input.docType,
      input.originalName,
      input.mimeType,
      input.sizeBytes,
      input.storagePublicId,
      input.storageFormat,
    ],
  );
}

export async function findDocument(id: string, d: Db = db): Promise<DocumentWithStorage | null> {
  const result = await d.query<DocumentWithStorage>(
    `SELECT ${DOCUMENT_COLUMNS}, business_id AS "businessId", request_id AS "requestId",
            storage_public_id AS "storagePublicId", storage_format AS "storageFormat"
     FROM verification_documents WHERE id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function deleteDocument(id: string, d: Db = db): Promise<void> {
  await d.query('DELETE FROM verification_documents WHERE id = $1', [id]);
}

// ---------- Admin ----------

export async function listRequestsByStatus(status: RequestStatus, d: Db = db): Promise<RequestSummaryDto[]> {
  const result = await d.query<RequestSummaryDto>(
    `SELECT r.id, r.status, r.submitted_at AS "submittedAt",
            b.id AS "businessId", b.business_name AS "businessName", b.business_type AS "businessType",
            s.name AS "stateName", u.full_name AS "ownerName", u.email AS "ownerEmail",
            (SELECT COUNT(*)::int FROM verification_documents x WHERE x.request_id = r.id) AS "documentCount"
     FROM verification_requests r
     JOIN businesses b ON b.id = r.business_id
     JOIN users u ON u.id = b.user_id
     JOIN states s ON s.id = b.state_id
     WHERE r.status = $1
     ORDER BY r.submitted_at ASC NULLS LAST`,
    [status],
  );
  return result.rows;
}

export async function upsertBadge(businessId: string, badge: string, awardedBy: string, d: Db = db): Promise<void> {
  await d.query(
    `INSERT INTO business_badges (business_id, badge, awarded_by) VALUES ($1, $2, $3)
     ON CONFLICT (business_id, badge) DO NOTHING`,
    [businessId, badge, awardedBy],
  );
}