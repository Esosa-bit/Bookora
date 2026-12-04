import { db, type Db } from '../pool';

export interface RequestSummary {
  id: string;
  title: string;
  serviceName: string;
  neighbourhood: string;
  lgaName: string;
  isEmergency: boolean;
  customerId: string;
  customerName: string;
}

export interface QuotationContext {
  requestId: string;
  requestTitle: string;
  totalKobo: number;
  customerId: string;
  customerName: string;
  customerEmail: string;
  businessUserId: string;
  businessName: string;
}

export interface BookingContext {
  id: string;
  requestId: string;
  title: string;
  status: string;
  scheduledStart: string | null;
  customerId: string;
  customerName: string;
  customerEmail: string;
  businessUserId: string;
  businessName: string;
  businessOwnerName: string;
  businessOwnerEmail: string;
}

export interface BusinessUser {
  userId: string;
  businessName: string;
  ownerName: string;
  ownerEmail: string;
}

export async function getRequestSummary(requestId: string, d: Db = db): Promise<RequestSummary | null> {
  const result = await d.query<RequestSummary>(
    `SELECT r.id, r.title, s.name AS "serviceName", r.neighbourhood, l.name AS "lgaName", r.is_emergency AS "isEmergency",
            r.customer_id AS "customerId", cu.full_name AS "customerName"
     FROM service_requests r
     JOIN services s ON s.id = r.service_id
     JOIN lgas l ON l.id = r.lga_id
     JOIN users cu ON cu.id = r.customer_id
     WHERE r.id = $1`,
    [requestId],
  );
  return result.rows[0] ?? null;
}

export async function listRecipientUsers(requestId: string, d: Db = db): Promise<{ userId: string; businessName: string }[]> {
  const result = await d.query<{ userId: string; businessName: string }>(
    `SELECT b.user_id AS "userId", b.business_name AS "businessName"
     FROM service_request_recipients rr JOIN businesses b ON b.id = rr.business_id
     WHERE rr.request_id = $1`,
    [requestId],
  );
  return result.rows;
}

export async function getQuotationContext(quotationId: string, d: Db = db): Promise<QuotationContext | null> {
  const result = await d.query<QuotationContext>(
    `SELECT q.request_id AS "requestId", r.title AS "requestTitle", q.total_kobo::float8 AS "totalKobo",
            r.customer_id AS "customerId", cu.full_name AS "customerName", cu.email AS "customerEmail",
            b.user_id AS "businessUserId", b.business_name AS "businessName"
     FROM quotations q
     JOIN service_requests r ON r.id = q.request_id
     JOIN users cu ON cu.id = r.customer_id
     JOIN businesses b ON b.id = q.business_id
     WHERE q.id = $1`,
    [quotationId],
  );
  return result.rows[0] ?? null;
}

/** Businesses whose quotation is still open on a request, other than the one being accepted. */
export async function listOtherOpenBidders(
  requestId: string,
  exceptQuotationId: string,
  d: Db = db,
): Promise<{ userId: string; businessName: string }[]> {
  const result = await d.query<{ userId: string; businessName: string }>(
    `SELECT b.user_id AS "userId", b.business_name AS "businessName"
     FROM quotations q JOIN businesses b ON b.id = q.business_id
     WHERE q.request_id = $1 AND q.id <> $2 AND q.status = 'submitted'`,
    [requestId, exceptQuotationId],
  );
  return result.rows;
}

const BOOKING_CONTEXT = `
  SELECT bk.id, bk.request_id AS "requestId", r.title, bk.status, bk.scheduled_start::text AS "scheduledStart",
         bk.customer_id AS "customerId", cu.full_name AS "customerName", cu.email AS "customerEmail",
         bz.user_id AS "businessUserId", bz.business_name AS "businessName",
         bu.full_name AS "businessOwnerName", bu.email AS "businessOwnerEmail"
  FROM bookings bk
  JOIN service_requests r ON r.id = bk.request_id
  JOIN users cu ON cu.id = bk.customer_id
  JOIN businesses bz ON bz.id = bk.business_id
  JOIN users bu ON bu.id = bz.user_id`;

export async function getBookingContext(bookingId: string, d: Db = db): Promise<BookingContext | null> {
  const result = await d.query<BookingContext>(`${BOOKING_CONTEXT} WHERE bk.id = $1`, [bookingId]);
  return result.rows[0] ?? null;
}

export async function getBusinessUser(businessId: string, d: Db = db): Promise<BusinessUser | null> {
  const result = await d.query<BusinessUser>(
    `SELECT b.user_id AS "userId", b.business_name AS "businessName", u.full_name AS "ownerName", u.email AS "ownerEmail"
     FROM businesses b JOIN users u ON u.id = b.user_id WHERE b.id = $1`,
    [businessId],
  );
  return result.rows[0] ?? null;
}

export async function getPaymentContext(
  paymentId: string,
  d: Db = db,
): Promise<{ status: string; amountKobo: number; bookingId: string; title: string; customerId: string; businessUserId: string } | null> {
  const result = await d.query<{ status: string; amountKobo: number; bookingId: string; title: string; customerId: string; businessUserId: string }>(
    `SELECT p.status, p.amount_kobo::float8 AS "amountKobo", p.booking_id AS "bookingId", r.title,
            p.customer_id AS "customerId", b.user_id AS "businessUserId"
     FROM payments p
     JOIN bookings bk ON bk.id = p.booking_id
     JOIN service_requests r ON r.id = bk.request_id
     JOIN businesses b ON b.id = p.business_id
     WHERE p.id = $1`,
    [paymentId],
  );
  return result.rows[0] ?? null;
}

/** Used by reminders: confirmed bookings starting on `date` that have not been reminded yet. */
export async function listBookingsDueForReminder(date: string, kind: string, d: Db = db): Promise<BookingContext[]> {
  const result = await d.query<BookingContext>(
    `${BOOKING_CONTEXT}
     WHERE bk.scheduled_start = $1::date
       AND bk.status IN ('confirmed', 'professional_assigned')
       AND NOT EXISTS (SELECT 1 FROM booking_reminders br WHERE br.booking_id = bk.id AND br.kind = $2)`,
    [date, kind],
  );
  return result.rows;
}

/** Claims the reminder. Only ONE caller can ever get `true`, so nobody is reminded twice. */
export async function claimReminder(bookingId: string, kind: string, d: Db = db): Promise<boolean> {
  const result = await d.query(
    'INSERT INTO booking_reminders (booking_id, kind) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING booking_id',
    [bookingId, kind],
  );
  return (result.rowCount ?? 0) > 0;
}