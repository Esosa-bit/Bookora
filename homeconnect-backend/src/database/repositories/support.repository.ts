import { db, type Db } from '../pool';

export type TicketStatus = 'open' | 'in_progress' | 'closed';

export interface TicketRow {
  id: string;
  userId: string | null;
  contactName: string;
  contactEmail: string;
  subject: string;
  category: string;
  status: TicketStatus;
  source: 'help' | 'contact_form';
  createdAt: Date;
  updatedAt: Date;
}

export interface TicketMessageRow {
  id: number;
  authorName: string;
  authorRole: 'user' | 'admin' | 'guest';
  body: string;
  createdAt: Date;
}

const TICKET_COLUMNS = `t.id, t.user_id AS "userId", t.contact_name AS "contactName", t.contact_email AS "contactEmail", t.subject,
  t.category, t.status, t.source, t.created_at AS "createdAt", t.updated_at AS "updatedAt"`;

export async function createTicket(
  t: { userId: string | null; name: string; email: string; subject: string; category: string; source: 'help' | 'contact_form' },
  d: Db = db,
): Promise<string> {
  const result = await d.query<{ id: string }>(
    `INSERT INTO support_tickets (user_id, contact_name, contact_email, subject, category, source) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [t.userId, t.name, t.email, t.subject, t.category, t.source],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Ticket insert returned no row');
  return row.id;
}

export async function addMessage(ticketId: string, authorId: string | null, role: 'user' | 'admin' | 'guest', body: string, d: Db = db): Promise<void> {
  await d.query('INSERT INTO ticket_messages (ticket_id, author_id, author_role, body) VALUES ($1, $2, $3, $4)', [ticketId, authorId, role, body]);
  await d.query('UPDATE support_tickets SET updated_at = NOW() WHERE id = $1', [ticketId]);
}

export async function findTicket(id: string, d: Db = db): Promise<TicketRow | null> {
  const result = await d.query<TicketRow>(`SELECT ${TICKET_COLUMNS} FROM support_tickets t WHERE t.id = $1`, [id]);
  return result.rows[0] ?? null;
}

export async function listMessages(ticketId: string, d: Db = db): Promise<TicketMessageRow[]> {
  const result = await d.query<TicketMessageRow>(
    `SELECT m.id::float8 AS id,
            CASE m.author_role WHEN 'admin' THEN 'Bookora support' WHEN 'guest' THEN t.contact_name ELSE COALESCE(u.full_name, t.contact_name) END AS "authorName",
            m.author_role AS "authorRole", m.body, m.created_at AS "createdAt"
     FROM ticket_messages m
     JOIN support_tickets t ON t.id = m.ticket_id
     LEFT JOIN users u ON u.id = m.author_id
     WHERE m.ticket_id = $1 ORDER BY m.id`,
    [ticketId],
  );
  return result.rows;
}

export async function listForUser(userId: string, d: Db = db): Promise<TicketRow[]> {
  const result = await d.query<TicketRow>(`SELECT ${TICKET_COLUMNS} FROM support_tickets t WHERE t.user_id = $1 ORDER BY t.updated_at DESC`, [userId]);
  return result.rows;
}

export async function listForAdmin(status: string | null, limit: number, offset: number, d: Db = db): Promise<(TicketRow & { total: number })[]> {
  const result = await d.query<TicketRow & { total: number }>(
    `SELECT ${TICKET_COLUMNS}, COUNT(*) OVER()::int AS total FROM support_tickets t
     WHERE ($1::text IS NULL OR t.status = $1::text)
     ORDER BY CASE t.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END, t.updated_at DESC
     LIMIT $2::int OFFSET $3::int`,
    [status, limit, offset],
  );
  return result.rows;
}

export async function setStatus(id: string, status: TicketStatus, d: Db = db): Promise<void> {
  await d.query('UPDATE support_tickets SET status = $2, updated_at = NOW() WHERE id = $1', [id, status]);
}