import { db, type Db } from '../pool';

export interface ReviewRow {
  id: string;
  bookingId: string;
  customerId: string;
  businessId: string;
  businessUserId: string;
  rating: number;
  comment: string;
  status: 'published' | 'hidden';
  businessResponse: string | null;
}

export interface MyReviewDto {
  id: string;
  bookingId: string;
  rating: number;
  comment: string;
  status: 'published' | 'hidden';
  businessName: string;
  bookingTitle: string;
  businessResponse: string | null;
  createdAt: Date;
}

export interface AwaitingReviewDto {
  bookingId: string;
  title: string;
  businessName: string;
  confirmedAt: Date;
}

export interface PublicReviewRow {
  id: string;
  rating: number;
  comment: string;
  createdAt: Date;
  reviewerFullName: string;
  serviceName: string;
  businessResponse: string | null;
  businessRespondedAt: Date | null;
}

export interface BusinessReviewRow {
  id: string;
  rating: number;
  comment: string;
  status: 'published' | 'hidden';
  reviewerFullName: string;
  bookingTitle: string;
  businessResponse: string | null;
  businessRespondedAt: Date | null;
  createdAt: Date;
  reportedByMe: boolean;
}

export interface AdminReviewDto {
  id: string;
  rating: number;
  comment: string;
  status: 'published' | 'hidden';
  hiddenReason: string | null;
  businessName: string;
  customerName: string;
  customerEmail: string;
  bookingTitle: string;
  businessResponse: string | null;
  createdAt: Date;
  openReports: number;
}

export interface ReportDto {
  id: string;
  reason: string;
  status: 'open' | 'upheld' | 'dismissed';
  reporterName: string;
  createdAt: Date;
}

// ---------- Writing ----------

export async function insertReview(
  r: { bookingId: string; customerId: string; businessId: string; rating: number; comment: string },
  d: Db = db,
): Promise<string> {
  const result = await d.query<{ id: string }>(
    `INSERT INTO reviews (booking_id, customer_id, business_id, rating, comment) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [r.bookingId, r.customerId, r.businessId, r.rating, r.comment],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Review insert returned no row');
  return row.id;
}

export async function setResponse(id: string, body: string, d: Db = db): Promise<void> {
  await d.query('UPDATE reviews SET business_response = $2, business_responded_at = NOW(), updated_at = NOW() WHERE id = $1', [id, body]);
}

export async function setStatus(id: string, status: 'published' | 'hidden', adminId: string | null, reason: string | null, d: Db = db): Promise<void> {
  await d.query(
    `UPDATE reviews
     SET status = $2, hidden_reason = $4, hidden_by = $3, hidden_at = CASE WHEN $2 = 'hidden' THEN NOW() ELSE NULL END, updated_at = NOW()
     WHERE id = $1`,
    [id, status, status === 'hidden' ? adminId : null, status === 'hidden' ? reason : null],
  );
}

/** Recalculates a business's average and count from PUBLISHED reviews only. */
export async function recomputeRating(businessId: string, d: Db = db): Promise<{ average: number | null; count: number }> {
  const result = await d.query<{ average: number | null; count: number }>(
    `UPDATE businesses b
     SET rating_avg = s.avg, rating_count = s.cnt, updated_at = NOW()
     FROM (SELECT ROUND(AVG(rating)::numeric, 2) AS avg, COUNT(*)::int AS cnt
           FROM reviews WHERE business_id = $1 AND status = 'published') s
     WHERE b.id = $1
     RETURNING b.rating_avg::float8 AS average, b.rating_count AS count`,
    [businessId],
  );
  return result.rows[0] ?? { average: null, count: 0 };
}

/** Adds or removes the automatic badge. The badge has no "awarded by" because no person decides it. */
export async function syncTopRatedBadge(businessId: string, qualifies: boolean, d: Db = db): Promise<void> {
  if (qualifies) {
    await d.query(
      `INSERT INTO business_badges (business_id, badge, awarded_by) VALUES ($1, 'top_rated', NULL) ON CONFLICT (business_id, badge) DO NOTHING`,
      [businessId],
    );
  } else {
    await d.query(`DELETE FROM business_badges WHERE business_id = $1 AND badge = 'top_rated'`, [businessId]);
  }
}

// ---------- Reading ----------

export async function findById(id: string, d: Db = db): Promise<ReviewRow | null> {
  const result = await d.query<ReviewRow>(
    `SELECT r.id, r.booking_id AS "bookingId", r.customer_id AS "customerId", r.business_id AS "businessId",
            b.user_id AS "businessUserId", r.rating, r.comment, r.status, r.business_response AS "businessResponse"
     FROM reviews r JOIN businesses b ON b.id = r.business_id WHERE r.id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function findByBooking(customerId: string, bookingId: string, d: Db = db): Promise<MyReviewDto | null> {
  const result = await d.query<MyReviewDto>(
    `SELECT r.id, r.booking_id AS "bookingId", r.rating, r.comment, r.status, bz.business_name AS "businessName",
            q.title AS "bookingTitle", r.business_response AS "businessResponse", r.created_at AS "createdAt"
     FROM reviews r
     JOIN bookings bk ON bk.id = r.booking_id
     JOIN service_requests q ON q.id = bk.request_id
     JOIN businesses bz ON bz.id = r.business_id
     WHERE r.customer_id = $1 AND r.booking_id = $2`,
    [customerId, bookingId],
  );
  return result.rows[0] ?? null;
}

export async function listByCustomer(customerId: string, d: Db = db): Promise<MyReviewDto[]> {
  const result = await d.query<MyReviewDto>(
    `SELECT r.id, r.booking_id AS "bookingId", r.rating, r.comment, r.status, bz.business_name AS "businessName",
            q.title AS "bookingTitle", r.business_response AS "businessResponse", r.created_at AS "createdAt"
     FROM reviews r
     JOIN bookings bk ON bk.id = r.booking_id
     JOIN service_requests q ON q.id = bk.request_id
     JOIN businesses bz ON bz.id = r.business_id
     WHERE r.customer_id = $1 ORDER BY r.created_at DESC`,
    [customerId],
  );
  return result.rows;
}

/** Confirmed jobs that have not been reviewed yet. */
export async function listAwaiting(customerId: string, d: Db = db): Promise<AwaitingReviewDto[]> {
  const result = await d.query<AwaitingReviewDto>(
    `SELECT bk.id AS "bookingId", q.title, bz.business_name AS "businessName", bk.customer_confirmed_at AS "confirmedAt"
     FROM bookings bk
     JOIN service_requests q ON q.id = bk.request_id
     JOIN businesses bz ON bz.id = bk.business_id
     WHERE bk.customer_id = $1 AND bk.status = 'customer_confirmed'
       AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.booking_id = bk.id)
     ORDER BY bk.customer_confirmed_at DESC`,
    [customerId],
  );
  return result.rows;
}

export async function listPublic(businessId: string, limit: number, offset: number, d: Db = db): Promise<PublicReviewRow[]> {
  const result = await d.query<PublicReviewRow>(
    `SELECT r.id, r.rating, r.comment, r.created_at AS "createdAt", cu.full_name AS "reviewerFullName",
            s.name AS "serviceName", r.business_response AS "businessResponse", r.business_responded_at AS "businessRespondedAt"
     FROM reviews r
     JOIN users cu ON cu.id = r.customer_id
     JOIN bookings bk ON bk.id = r.booking_id
     JOIN service_requests q ON q.id = bk.request_id
     JOIN services s ON s.id = q.service_id
     WHERE r.business_id = $1 AND r.status = 'published'
     ORDER BY r.created_at DESC LIMIT $2::int OFFSET $3::int`,
    [businessId, limit, offset],
  );
  return result.rows;
}

/** Counts of 1 to 5 star reviews, from published reviews only. */
export async function summary(businessId: string, d: Db = db): Promise<{ average: number | null; count: number; distribution: number[] }> {
  const result = await d.query<{ rating: number; count: number }>(
    `SELECT rating::int AS rating, COUNT(*)::int AS count FROM reviews
     WHERE business_id = $1 AND status = 'published' GROUP BY rating`,
    [businessId],
  );
  const distribution = [0, 0, 0, 0, 0];
  let total = 0;
  let sum = 0;
  for (const row of result.rows) {
    distribution[row.rating - 1] = row.count;
    total += row.count;
    sum += row.rating * row.count;
  }
  return { average: total > 0 ? Math.round((sum / total) * 100) / 100 : null, count: total, distribution };
}

export async function listForBusiness(businessId: string, userId: string, d: Db = db): Promise<BusinessReviewRow[]> {
  const result = await d.query<BusinessReviewRow>(
    `SELECT r.id, r.rating, r.comment, r.status, cu.full_name AS "reviewerFullName", q.title AS "bookingTitle",
            r.business_response AS "businessResponse", r.business_responded_at AS "businessRespondedAt",
            r.created_at AS "createdAt",
            EXISTS (SELECT 1 FROM review_reports rp WHERE rp.review_id = r.id AND rp.reporter_id = $2) AS "reportedByMe"
     FROM reviews r
     JOIN users cu ON cu.id = r.customer_id
     JOIN bookings bk ON bk.id = r.booking_id
     JOIN service_requests q ON q.id = bk.request_id
     WHERE r.business_id = $1 ORDER BY r.created_at DESC`,
    [businessId, userId],
  );
  return result.rows;
}

// ---------- Reports and moderation ----------

export async function insertReport(reviewId: string, reporterId: string, reason: string, d: Db = db): Promise<void> {
  await d.query('INSERT INTO review_reports (review_id, reporter_id, reason) VALUES ($1, $2, $3)', [reviewId, reporterId, reason]);
}

export async function listReports(reviewId: string, d: Db = db): Promise<ReportDto[]> {
  const result = await d.query<ReportDto>(
    `SELECT rp.id, rp.reason, rp.status, u.full_name AS "reporterName", rp.created_at AS "createdAt"
     FROM review_reports rp JOIN users u ON u.id = rp.reporter_id WHERE rp.review_id = $1 ORDER BY rp.created_at`,
    [reviewId],
  );
  return result.rows;
}

export async function findReport(id: string, d: Db = db): Promise<{ id: string; reviewId: string; status: string } | null> {
  const result = await d.query<{ id: string; reviewId: string; status: string }>(
    'SELECT id, review_id AS "reviewId", status FROM review_reports WHERE id = $1',
    [id],
  );
  return result.rows[0] ?? null;
}

export async function resolveReport(id: string, status: 'upheld' | 'dismissed', adminId: string, d: Db = db): Promise<void> {
  await d.query(
    `UPDATE review_reports SET status = $2, resolved_by = $3, resolved_at = NOW() WHERE id = $1 AND status = 'open'`,
    [id, status, adminId],
  );
}

export async function resolveOpenReportsFor(reviewId: string, status: 'upheld' | 'dismissed', adminId: string, d: Db = db): Promise<void> {
  await d.query(
    `UPDATE review_reports SET status = $2, resolved_by = $3, resolved_at = NOW() WHERE review_id = $1 AND status = 'open'`,
    [reviewId, status, adminId],
  );
}

export async function listForAdmin(
  filters: { status: string | null; reportedOnly: boolean },
  limit: number,
  offset: number,
  d: Db = db,
): Promise<(AdminReviewDto & { total: number })[]> {
  const result = await d.query<AdminReviewDto & { total: number }>(
    `SELECT r.id, r.rating, r.comment, r.status, r.hidden_reason AS "hiddenReason", bz.business_name AS "businessName",
            cu.full_name AS "customerName", cu.email AS "customerEmail", q.title AS "bookingTitle",
            r.business_response AS "businessResponse", r.created_at AS "createdAt",
            (SELECT COUNT(*)::int FROM review_reports rp WHERE rp.review_id = r.id AND rp.status = 'open') AS "openReports",
            COUNT(*) OVER()::int AS total
     FROM reviews r
     JOIN users cu ON cu.id = r.customer_id
     JOIN businesses bz ON bz.id = r.business_id
     JOIN bookings bk ON bk.id = r.booking_id
     JOIN service_requests q ON q.id = bk.request_id
     WHERE ($1::text IS NULL OR r.status = $1::text)
       AND (NOT $2::boolean OR EXISTS (SELECT 1 FROM review_reports rp WHERE rp.review_id = r.id AND rp.status = 'open'))
     ORDER BY (SELECT COUNT(*) FROM review_reports rp WHERE rp.review_id = r.id AND rp.status = 'open') DESC, r.created_at DESC
     LIMIT $3::int OFFSET $4::int`,
    [filters.status, filters.reportedOnly, limit, offset],
  );
  return result.rows;
}