import { db, type Db } from '../pool';

export type NotificationType =
  | 'new_request'
  | 'new_quotation'
  | 'quotation_accepted'
  | 'quotation_rejected'
  | 'booking_update'
  | 'booking_cancelled'
  | 'job_confirmed'
  | 'payment_received'
  | 'verification_update'
  | 'new_message'
  | 'booking_reminder'
  | 'review_received'
  | 'review_response'
  | 'dispute_opened'
  | 'dispute_update'
  | 'support_reply'
  | 'announcement';

export interface NotificationDto {
  id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  link: string | null;
  readAt: Date | null;
  createdAt: Date;
}

const COLUMNS = `id, type, title, body, link, read_at AS "readAt", created_at AS "createdAt"`;

export async function insertNotification(
  n: { userId: string; type: NotificationType; title: string; body: string | null; link: string | null },
  d: Db = db,
): Promise<NotificationDto> {
  const result = await d.query<NotificationDto>(
    `INSERT INTO notifications (user_id, type, title, body, link) VALUES ($1, $2, $3, $4, $5) RETURNING ${COLUMNS}`,
    [n.userId, n.type, n.title, n.body, n.link],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Notification insert returned no row');
  return row;
}

export async function listForUser(userId: string, limit: number, unreadOnly: boolean, d: Db = db): Promise<NotificationDto[]> {
  const result = await d.query<NotificationDto>(
    `SELECT ${COLUMNS} FROM notifications
     WHERE user_id = $1 AND (NOT $2::boolean OR read_at IS NULL)
     ORDER BY created_at DESC, id DESC LIMIT $3::int`,
    [userId, unreadOnly, limit],
  );
  return result.rows;
}

export async function unreadCount(userId: string, d: Db = db): Promise<number> {
  const result = await d.query<{ count: number }>(
    'SELECT COUNT(*)::int AS count FROM notifications WHERE user_id = $1 AND read_at IS NULL',
    [userId],
  );
  return result.rows[0]?.count ?? 0;
}

/** Scoped to the owner, so nobody can mark someone else's notification. */
export async function markRead(userId: string, id: string, d: Db = db): Promise<boolean> {
  const result = await d.query(
    'UPDATE notifications SET read_at = COALESCE(read_at, NOW()) WHERE id = $1 AND user_id = $2',
    [id, userId],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function markAllRead(userId: string, d: Db = db): Promise<number> {
  const result = await d.query('UPDATE notifications SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL', [userId]);
  return result.rowCount ?? 0;
}