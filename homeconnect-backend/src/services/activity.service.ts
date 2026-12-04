import { logger } from '../config/logger';
import * as activity from '../database/repositories/activity.repository';

export interface ActivityInput {
  actorId: string | null; // null = the system itself (for example a webhook)
  actorRole: string | null;
  action: string;
  entityType?: string;
  entityId?: string;
  details?: Record<string, unknown>;
}

export async function logActivity(input: ActivityInput): Promise<void> {
  try {
    await activity.insertActivity({
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: input.action,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      details: input.details ?? {},
    });
  } catch (error) {
    logger.error({ err: error, action: input.action }, 'Could not write the activity log');
  }
}

export async function listActivity(filters: { action?: string | undefined; entityType?: string | undefined }, page: number) {
  const pageSize = 30;
  const rows = await activity.listActivity(
    { action: filters.action ? filters.action : null, entityType: filters.entityType ? filters.entityType : null },
    pageSize,
    (page - 1) * pageSize,
  );
  const total = rows[0]?.total ?? 0;
  return {
    entries: rows.map(({ total: _total, ...entry }) => entry),
    meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  };
}