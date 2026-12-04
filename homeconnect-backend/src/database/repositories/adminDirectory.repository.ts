import { db, type Db } from '../pool';

export interface AdminUserRow {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  status: 'active' | 'suspended';
  emailVerified: boolean;
  createdAt: Date;
  lastLoginAt: Date | null;
  businessId: string | null;
  businessName: string | null;
  verificationStatus: string | null;
  ratingAvg: number | null;
  ratingCount: number | null;
  completedJobs: number | null;
  total: number;
}

export interface AdminBookingRow {
  id: string;
  title: string;
  status: string;
  agreedTotalKobo: number;
  paidKobo: number;
  customerName: string;
  businessName: string;
  createdAt: Date;
  total: number;
}

export interface AdminQuotationRow {
  id: string;
  requestTitle: string;
  businessName: string;
  status: string;
  totalKobo: number;
  validUntil: string;
  createdAt: Date;
  total: number;
}

export async function listUsers(
  p: { role: 'customer' | 'business'; pattern: string | null; status: string | null; verification: string | null; limit: number; offset: number },
  d: Db = db,
): Promise<AdminUserRow[]> {
  const result = await d.query<AdminUserRow>(
    `SELECT u.id, u.full_name AS "fullName", u.email, u.phone, u.status, (u.email_verified_at IS NOT NULL) AS "emailVerified",
            u.created_at AS "createdAt", u.last_login_at AS "lastLoginAt",
            b.id AS "businessId", b.business_name AS "businessName", b.verification_status AS "verificationStatus",
            b.rating_avg::float8 AS "ratingAvg", b.rating_count AS "ratingCount", b.completed_jobs AS "completedJobs",
            COUNT(*) OVER()::int AS total
     FROM users u LEFT JOIN businesses b ON b.user_id = u.id
     WHERE u.role = $1
       AND ($2::text IS NULL OR u.full_name ILIKE $2::text ESCAPE '\\' OR u.email::text ILIKE $2::text ESCAPE '\\'
            OR b.business_name ILIKE $2::text ESCAPE '\\')
       AND ($3::text IS NULL OR u.status = $3::text)
       AND ($4::text IS NULL OR b.verification_status = $4::text)
     ORDER BY u.created_at DESC LIMIT $5::int OFFSET $6::int`,
    [p.role, p.pattern, p.status, p.verification, p.limit, p.offset],
  );
  return result.rows;
}

export async function setUserStatus(userId: string, status: 'active' | 'suspended', d: Db = db): Promise<{ role: string } | null> {
  const result = await d.query<{ role: string }>('UPDATE users SET status = $2, updated_at = NOW() WHERE id = $1 RETURNING role', [userId, status]);
  return result.rows[0] ?? null;
}

/** Suspending verification removes the badges an admin awarded. The automatic Top Rated badge is kept. */
export async function suspendBusinessVerification(businessId: string, d: Db = db): Promise<boolean> {
  const result = await d.query(`UPDATE businesses SET verification_status = 'suspended', updated_at = NOW() WHERE id = $1`, [businessId]);
  await d.query(`DELETE FROM business_badges WHERE business_id = $1 AND badge <> 'top_rated'`, [businessId]);
  return (result.rowCount ?? 0) > 0;
}

export async function resetBusinessVerification(businessId: string, d: Db = db): Promise<boolean> {
  const result = await d.query(
    `UPDATE businesses SET verification_status = 'not_submitted', updated_at = NOW() WHERE id = $1 AND verification_status = 'suspended'`,
    [businessId],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function listBookings(
  p: { status: string | null; pattern: string | null; limit: number; offset: number },
  d: Db = db,
): Promise<AdminBookingRow[]> {
  const result = await d.query<AdminBookingRow>(
    `SELECT bk.id, r.title, bk.status, bk.agreed_total_kobo::float8 AS "agreedTotalKobo",
            (SELECT COALESCE(SUM(pm.amount_kobo), 0)::float8 FROM payments pm WHERE pm.booking_id = bk.id AND pm.status = 'success') AS "paidKobo",
            cu.full_name AS "customerName", bz.business_name AS "businessName", bk.created_at AS "createdAt",
            COUNT(*) OVER()::int AS total
     FROM bookings bk
     JOIN service_requests r ON r.id = bk.request_id
     JOIN users cu ON cu.id = bk.customer_id
     JOIN businesses bz ON bz.id = bk.business_id
     WHERE ($1::text IS NULL OR bk.status = $1::text)
       AND ($2::text IS NULL OR r.title ILIKE $2::text ESCAPE '\\' OR cu.full_name ILIKE $2::text ESCAPE '\\' OR bz.business_name ILIKE $2::text ESCAPE '\\')
     ORDER BY bk.created_at DESC LIMIT $3::int OFFSET $4::int`,
    [p.status, p.pattern, p.limit, p.offset],
  );
  return result.rows;
}

export async function listQuotations(
  p: { status: string | null; pattern: string | null; limit: number; offset: number },
  d: Db = db,
): Promise<AdminQuotationRow[]> {
  const result = await d.query<AdminQuotationRow>(
    `SELECT q.id, r.title AS "requestTitle", bz.business_name AS "businessName", q.status,
            q.total_kobo::float8 AS "totalKobo", q.valid_until::text AS "validUntil", q.created_at AS "createdAt",
            COUNT(*) OVER()::int AS total
     FROM quotations q
     JOIN service_requests r ON r.id = q.request_id
     JOIN businesses bz ON bz.id = q.business_id
     WHERE ($1::text IS NULL OR q.status = $1::text)
       AND ($2::text IS NULL OR r.title ILIKE $2::text ESCAPE '\\' OR bz.business_name ILIKE $2::text ESCAPE '\\')
     ORDER BY q.created_at DESC LIMIT $3::int OFFSET $4::int`,
    [p.status, p.pattern, p.limit, p.offset],
  );
  return result.rows;
}

// ---------- Reports ----------

export interface Overview {
  customers: number;
  businesses: number;
  verifiedBusinesses: number;
  openRequests: number;
  activeBookings: number;
  openDisputes: number;
  openTickets: number;
  pendingVerifications: number;
  reportedReviews: number;
  paymentsNeedingReview: number;
  grossKobo: number;
  commissionKobo: number;
  averageRating: number | null;
}

export async function overview(d: Db = db): Promise<Overview> {
  const result = await d.query<Overview>(
    `SELECT
       (SELECT COUNT(*) FROM users WHERE role = 'customer')::int AS customers,
       (SELECT COUNT(*) FROM users WHERE role = 'business')::int AS businesses,
       (SELECT COUNT(*) FROM businesses WHERE verification_status = 'verified')::int AS "verifiedBusinesses",
       (SELECT COUNT(*) FROM service_requests WHERE status = 'open')::int AS "openRequests",
       (SELECT COUNT(*) FROM bookings WHERE status NOT IN ('customer_confirmed', 'cancelled'))::int AS "activeBookings",
       (SELECT COUNT(*) FROM disputes WHERE status <> 'resolved')::int AS "openDisputes",
       (SELECT COUNT(*) FROM support_tickets WHERE status <> 'closed')::int AS "openTickets",
       (SELECT COUNT(*) FROM verification_requests WHERE status = 'pending')::int AS "pendingVerifications",
       (SELECT COUNT(DISTINCT review_id) FROM review_reports WHERE status = 'open')::int AS "reportedReviews",
       (SELECT COUNT(*) FROM payments WHERE needs_review)::int AS "paymentsNeedingReview",
       (SELECT COALESCE(SUM(amount_kobo), 0)::float8 FROM payments WHERE status = 'success') AS "grossKobo",
       (SELECT COALESCE(SUM(commission_kobo), 0)::float8 FROM payments WHERE status = 'success') AS "commissionKobo",
       (SELECT ROUND(AVG(rating)::numeric, 2)::float8 FROM reviews WHERE status = 'published') AS "averageRating"`,
  );
  const row = result.rows[0];
  if (!row) throw new Error('Overview returned no row');
  return row;
}

export interface DayPoint {
  day: string;
  signups: number;
  requests: number;
  bookings: number;
  paidKobo: number;
}

/** One row per day for the last `days` days (Lagos time), including days with nothing. */
export async function dailySeries(days: number, d: Db = db): Promise<DayPoint[]> {
  const result = await d.query<DayPoint>(
    `WITH days AS (
       SELECT g::date AS day FROM generate_series(
         ((NOW() AT TIME ZONE 'Africa/Lagos')::date - ($1::int - 1))::timestamp,
         (NOW() AT TIME ZONE 'Africa/Lagos')::date::timestamp,
         INTERVAL '1 day') AS g
     )
     SELECT days.day::text AS day,
       (SELECT COUNT(*) FROM users x WHERE (x.created_at AT TIME ZONE 'Africa/Lagos')::date = days.day)::int AS signups,
       (SELECT COUNT(*) FROM service_requests x WHERE (x.created_at AT TIME ZONE 'Africa/Lagos')::date = days.day)::int AS requests,
       (SELECT COUNT(*) FROM bookings x WHERE (x.created_at AT TIME ZONE 'Africa/Lagos')::date = days.day)::int AS bookings,
       (SELECT COALESCE(SUM(x.amount_kobo), 0)::float8 FROM payments x
         WHERE x.status = 'success' AND (x.paid_at AT TIME ZONE 'Africa/Lagos')::date = days.day) AS "paidKobo"
     FROM days ORDER BY days.day`,
    [days],
  );
  return result.rows;
}

export async function topCategories(days: number, d: Db = db): Promise<{ name: string; requests: number }[]> {
  const result = await d.query<{ name: string; requests: number }>(
    `SELECT c.name, COUNT(*)::int AS requests
     FROM service_requests r JOIN services s ON s.id = r.service_id JOIN service_categories c ON c.id = s.category_id
     WHERE r.created_at > NOW() - make_interval(days => $1::int)
     GROUP BY c.name ORDER BY requests DESC, c.name LIMIT 8`,
    [days],
  );
  return result.rows;
}

export async function bookingsByStatus(d: Db = db): Promise<{ status: string; count: number }[]> {
  const result = await d.query<{ status: string; count: number }>('SELECT status, COUNT(*)::int AS count FROM bookings GROUP BY status ORDER BY count DESC');
  return result.rows;
}