import { db, type Db } from '../pool';

export type Side = 'customer' | 'business';

export interface ConversationInfo {
  id: string;
  customerId: string;
  businessId: string;
  businessUserId: string;
  customerName: string;
  businessName: string;
  businessLogoUrl: string | null;
}

export interface ConversationListItem {
  id: string;
  otherName: string;
  otherLogoUrl: string | null;
  otherBusinessId: string | null;
  lastBody: string | null;
  lastMessageAt: Date | null;
  lastSenderId: string | null;
  unreadCount: number;
}

export interface MessageDto {
  id: string;
  seq: number;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: Date;
  requestId: string | null;
  requestTitle: string | null;
}

/** One conversation per customer and business pair. Safe to call repeatedly. */
export async function findOrCreate(customerId: string, businessId: string, d: Db = db): Promise<string> {
  const result = await d.query<{ id: string }>(
    `INSERT INTO conversations (customer_id, business_id) VALUES ($1, $2)
     ON CONFLICT (customer_id, business_id) DO UPDATE SET customer_id = EXCLUDED.customer_id
     RETURNING id`,
    [customerId, businessId],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Conversation upsert returned no row');
  return row.id;
}

export async function findInfo(id: string, d: Db = db): Promise<ConversationInfo | null> {
  const result = await d.query<ConversationInfo>(
    `SELECT c.id, c.customer_id AS "customerId", c.business_id AS "businessId", b.user_id AS "businessUserId",
            cu.full_name AS "customerName", b.business_name AS "businessName", b.logo_url AS "businessLogoUrl"
     FROM conversations c
     JOIN businesses b ON b.id = c.business_id
     JOIN users cu ON cu.id = c.customer_id
     WHERE c.id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

/** Unread = messages from the OTHER person that arrived after this side last looked. */
const UNREAD_FOR_SIDE = `
  (SELECT COUNT(*)::int FROM messages m
    WHERE m.conversation_id = c.id
      AND m.created_at > COALESCE(CASE WHEN $2::text = 'customer' THEN c.customer_last_read_at ELSE c.business_last_read_at END, 'epoch'::timestamptz)
      AND m.sender_id <> CASE WHEN $2::text = 'customer' THEN c.customer_id ELSE b.user_id END)`;

export async function listForUser(userId: string, side: Side, d: Db = db): Promise<ConversationListItem[]> {
  const result = await d.query<ConversationListItem>(
    `SELECT c.id,
            CASE WHEN $2::text = 'customer' THEN b.business_name ELSE cu.full_name END AS "otherName",
            CASE WHEN $2::text = 'customer' THEN b.logo_url END AS "otherLogoUrl",
            CASE WHEN $2::text = 'customer' THEN b.id END AS "otherBusinessId",
            lm.body AS "lastBody", c.last_message_at AS "lastMessageAt", lm.sender_id AS "lastSenderId",
            ${UNREAD_FOR_SIDE} AS "unreadCount"
     FROM conversations c
     JOIN businesses b ON b.id = c.business_id
     JOIN users cu ON cu.id = c.customer_id
     LEFT JOIN LATERAL (SELECT body, sender_id FROM messages WHERE conversation_id = c.id ORDER BY seq DESC LIMIT 1) lm ON TRUE
     WHERE c.last_message_at IS NOT NULL
       AND (($2::text = 'customer' AND c.customer_id = $1) OR ($2::text = 'business' AND b.user_id = $1))
     ORDER BY c.last_message_at DESC`,
    [userId, side],
  );
  return result.rows;
}

export async function unreadForConversation(conversationId: string, side: Side, d: Db = db): Promise<number> {
  const result = await d.query<{ unread: number }>(
    `SELECT ${UNREAD_FOR_SIDE} AS unread
     FROM conversations c JOIN businesses b ON b.id = c.business_id
     WHERE c.id = $1`,
    [conversationId, side],
  );
  return result.rows[0]?.unread ?? 0;
}

export async function unreadTotal(userId: string, side: Side, d: Db = db): Promise<number> {
  const result = await d.query<{ total: number }>(
    `SELECT COALESCE(SUM(${UNREAD_FOR_SIDE}), 0)::int AS total
     FROM conversations c JOIN businesses b ON b.id = c.business_id
     WHERE (($2::text = 'customer' AND c.customer_id = $1) OR ($2::text = 'business' AND b.user_id = $1))`,
    [userId, side],
  );
  return result.rows[0]?.total ?? 0;
}

export async function markRead(conversationId: string, side: Side, d: Db = db): Promise<void> {
  await d.query(
    `UPDATE conversations
     SET customer_last_read_at = CASE WHEN $2::text = 'customer' THEN NOW() ELSE customer_last_read_at END,
         business_last_read_at = CASE WHEN $2::text = 'business' THEN NOW() ELSE business_last_read_at END
     WHERE id = $1`,
    [conversationId, side],
  );
}

/** Sending counts as reading: the sender has obviously seen the conversation. */
export async function touchSent(conversationId: string, side: Side, d: Db = db): Promise<void> {
  await d.query(
    `UPDATE conversations
     SET last_message_at = NOW(),
         customer_last_read_at = CASE WHEN $2::text = 'customer' THEN NOW() ELSE customer_last_read_at END,
         business_last_read_at = CASE WHEN $2::text = 'business' THEN NOW() ELSE business_last_read_at END
     WHERE id = $1`,
    [conversationId, side],
  );
}

const MESSAGE_SELECT = `
  SELECT m.id, m.seq::float8 AS seq, m.conversation_id AS "conversationId", m.sender_id AS "senderId", m.body,
         m.created_at AS "createdAt", m.request_id AS "requestId", r.title AS "requestTitle"
  FROM messages m
  LEFT JOIN service_requests r ON r.id = m.request_id`;

export async function insertMessage(
  conversationId: string,
  senderId: string,
  requestId: string | null,
  body: string,
  d: Db = db,
): Promise<MessageDto> {
  const inserted = await d.query<{ id: string }>(
    'INSERT INTO messages (conversation_id, sender_id, request_id, body) VALUES ($1, $2, $3, $4) RETURNING id',
    [conversationId, senderId, requestId, body],
  );
  const id = inserted.rows[0]?.id;
  if (!id) throw new Error('Message insert returned no row');
  const result = await d.query<MessageDto>(`${MESSAGE_SELECT} WHERE m.id = $1`, [id]);
  const row = result.rows[0];
  if (!row) throw new Error('Message could not be reloaded');
  return row;
}

/** Newest first. `before` is a seq cursor for "older messages". */
export async function listMessages(conversationId: string, before: number | null, limit: number, d: Db = db): Promise<MessageDto[]> {
  const result = await d.query<MessageDto>(
    `${MESSAGE_SELECT}
     WHERE m.conversation_id = $1 AND ($2::bigint IS NULL OR m.seq < $2::bigint)
     ORDER BY m.seq DESC LIMIT $3::int`,
    [conversationId, before, limit],
  );
  return result.rows;
}

// ---------- Who is allowed to talk to whom ----------

/** A request links the two parties when the customer made it and the business received it. */
export async function requestLinksParties(requestId: string, customerId: string, businessId: string, d: Db = db): Promise<boolean> {
  const result = await d.query(
    `SELECT 1 FROM service_requests r
     JOIN service_request_recipients rr ON rr.request_id = r.id
     WHERE r.id = $1 AND r.customer_id = $2 AND rr.business_id = $3`,
    [requestId, customerId, businessId],
  );
  return result.rows.length > 0;
}