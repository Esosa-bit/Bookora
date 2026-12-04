import { db, type Db } from '../pool';

export interface ActivityDto {
  id: number;
  actorId: string | null;
  actorName: string | null;
  actorRole: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  details: Record<string, unknown>;
  createdAt: Date;
}

export async function insertActivity(
  a: { actorId: string | null; actorRole: string | null; action: string; entityType: string | null; entityId: string | null; details: Record<string, unknown> },
  d: Db = db,
): Promise<void> {
  await d.query(
    'INSERT INTO activity_logs (actor_id, actor_role, action, entity_type, entity_id, details) VALUES ($1, $2, $3, $4, $5, $6::jsonb)',
    [a.actorId, a.actorRole, a.action, a.entityType, a.entityId, JSON.stringify(a.details)],
  );
}

export async function listActivity(
  filters: { action: string | null; entityType: string | null },
  limit: number,
  offset: number,
  d: Db = db,
): Promise<(ActivityDto & { total: number })[]> {
  const result = await d.query<ActivityDto & { total: number }>(
    `SELECT a.id, a.actor_id AS "actorId", u.full_name AS "actorName", a.actor_role AS "actorRole", a.action,
            a.entity_type AS "entityType", a.entity_id AS "entityId", a.details, a.created_at AS "createdAt",
            COUNT(*) OVER()::int AS total
     FROM activity_logs a LEFT JOIN users u ON u.id = a.actor_id
     WHERE ($1::text IS NULL OR a.action = $1::text) AND ($2::text IS NULL OR a.entity_type = $2::text)
     ORDER BY a.id DESC LIMIT $3::int OFFSET $4::int`,
    [filters.action, filters.entityType, limit, offset],
  );
  return result.rows;
}