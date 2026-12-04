import { db, type Db } from '../pool';
import type { BookingStatus } from '../../utils/bookingStatus';

export interface BookingDto {
  id: string;
  requestId: string;
  quotationId: string;
  status: BookingStatus;
  agreedTotalKobo: number;
  quoteSnapshot: Record<string, unknown>;
  assignedTo: string | null;
  scheduledStart: string | null;
  cancelledBy: 'customer' | 'business' | null;
  cancelReason: string | null;
  customerConfirmedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  requestCreatedAt: Date;
  quotationReceivedAt: Date;
  title: string;
  serviceName: string;
  categoryName: string;
  stateName: string;
  lgaName: string;
  neighbourhood: string;
  streetAddress: string;
  landmark: string | null;
  customerId: string;
  customerName: string;
  customerPhone: string;
  businessId: string;
  businessUserId: string;
  businessName: string;
  businessPhone: string;
    paidKobo: number;
  businessCanReceivePayments: boolean;
}

export interface HistoryRow {
  status: string;
  note: string | null;
  createdAt: Date;
  changedByName: string | null;
}

// Only the two parties can ever load a booking, so full contact details are included here.
const BOOKING_SELECT = `
  SELECT bk.id, bk.request_id AS "requestId", bk.quotation_id AS "quotationId", bk.status,
         bk.agreed_total_kobo::float8 AS "agreedTotalKobo", bk.quote_snapshot AS "quoteSnapshot",
         bk.assigned_to AS "assignedTo", bk.scheduled_start::text AS "scheduledStart",
         bk.cancelled_by AS "cancelledBy", bk.cancel_reason AS "cancelReason",
         bk.customer_confirmed_at AS "customerConfirmedAt", bk.created_at AS "createdAt", bk.updated_at AS "updatedAt",
         r.created_at AS "requestCreatedAt", q.created_at AS "quotationReceivedAt",
         r.title, s.name AS "serviceName", c.name AS "categoryName", st.name AS "stateName", l.name AS "lgaName",
         r.neighbourhood, r.street_address AS "streetAddress", r.landmark,
         bk.customer_id AS "customerId", cu.full_name AS "customerName", cu.phone AS "customerPhone",
         bk.business_id AS "businessId", bz.user_id AS "businessUserId", bz.business_name AS "businessName",
                  bz.contact_phone AS "businessPhone",
         (SELECT COALESCE(SUM(p.amount_kobo), 0)::float8 FROM payments p
           WHERE p.booking_id = bk.id AND p.status = 'success') AS "paidKobo",
         (bz.paystack_subaccount_code IS NOT NULL) AS "businessCanReceivePayments"
  FROM bookings bk
  JOIN service_requests r ON r.id = bk.request_id
  JOIN quotations q ON q.id = bk.quotation_id
  JOIN services s ON s.id = r.service_id
  JOIN service_categories c ON c.id = s.category_id
  JOIN states st ON st.id = r.state_id
  JOIN lgas l ON l.id = r.lga_id
  JOIN users cu ON cu.id = bk.customer_id
  JOIN businesses bz ON bz.id = bk.business_id`;

export async function insertBooking(
  b: {
    requestId: string;
    quotationId: string;
    customerId: string;
    businessId: string;
    agreedTotalKobo: number;
    snapshot: Record<string, unknown>;
    scheduledStart: string | null;
  },
  d: Db = db,
): Promise<string> {
  const result = await d.query<{ id: string }>(
    `INSERT INTO bookings (request_id, quotation_id, customer_id, business_id, agreed_total_kobo, quote_snapshot, scheduled_start)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::date)
     RETURNING id`,
    [b.requestId, b.quotationId, b.customerId, b.businessId, b.agreedTotalKobo, JSON.stringify(b.snapshot), b.scheduledStart],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Booking insert returned no row');
  return row.id;
}

export async function listForCustomer(customerId: string, d: Db = db): Promise<BookingDto[]> {
  const result = await d.query<BookingDto>(`${BOOKING_SELECT} WHERE bk.customer_id = $1 ORDER BY bk.created_at DESC`, [customerId]);
  return result.rows;
}

export async function listForBusiness(businessId: string, d: Db = db): Promise<BookingDto[]> {
  const result = await d.query<BookingDto>(`${BOOKING_SELECT} WHERE bk.business_id = $1 ORDER BY bk.created_at DESC`, [businessId]);
  return result.rows;
}

export async function findById(id: string, d: Db = db): Promise<BookingDto | null> {
  const result = await d.query<BookingDto>(`${BOOKING_SELECT} WHERE bk.id = $1`, [id]);
  return result.rows[0] ?? null;
}

/** Locks the booking. Only call inside a transaction. */
export async function lockById(
  id: string,
  d: Db,
): Promise<{ id: string; status: BookingStatus; customerId: string; businessId: string; businessUserId: string } | null> {
  const result = await d.query<{ id: string; status: BookingStatus; customerId: string; businessId: string; businessUserId: string }>(
    `SELECT bk.id, bk.status, bk.customer_id AS "customerId", bk.business_id AS "businessId", bz.user_id AS "businessUserId"
     FROM bookings bk JOIN businesses bz ON bz.id = bk.business_id
     WHERE bk.id = $1 FOR UPDATE OF bk`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function setStatus(id: string, status: BookingStatus, assignedTo: string | null, d: Db = db): Promise<void> {
  await d.query(
    'UPDATE bookings SET status = $2, assigned_to = COALESCE($3, assigned_to), updated_at = NOW() WHERE id = $1',
    [id, status, assignedTo],
  );
}

export async function setCancelled(id: string, by: 'customer' | 'business', reason: string, d: Db = db): Promise<void> {
  await d.query(
    `UPDATE bookings SET status = 'cancelled', cancelled_by = $2, cancel_reason = $3, updated_at = NOW() WHERE id = $1`,
    [id, by, reason],
  );
}

export async function setCustomerConfirmed(id: string, d: Db = db): Promise<void> {
  await d.query(
    `UPDATE bookings SET status = 'customer_confirmed', customer_confirmed_at = NOW(), updated_at = NOW() WHERE id = $1`,
    [id],
  );
}

export async function addHistory(
  bookingId: string,
  status: string,
  changedBy: string,
  note: string | null,
  d: Db = db,
): Promise<void> {
  await d.query('INSERT INTO booking_status_history (booking_id, status, changed_by, note) VALUES ($1, $2, $3, $4)', [
    bookingId,
    status,
    changedBy,
    note,
  ]);
}

export async function listHistory(bookingId: string, d: Db = db): Promise<HistoryRow[]> {
  const result = await d.query<HistoryRow>(
    `SELECT h.status, h.note, h.created_at AS "createdAt", u.full_name AS "changedByName"
     FROM booking_status_history h LEFT JOIN users u ON u.id = h.changed_by
     WHERE h.booking_id = $1 ORDER BY h.id`,
    [bookingId],
  );
  return result.rows;
}

/** Feeds the "completed jobs" number the Phase 4 search ranking already uses. */
export async function incrementCompletedJobs(businessId: string, d: Db = db): Promise<void> {
  await d.query('UPDATE businesses SET completed_jobs = completed_jobs + 1, updated_at = NOW() WHERE id = $1', [businessId]);
}