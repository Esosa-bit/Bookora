import { logger } from '../config/logger';
import { db, type Db } from '../database/pool';
import * as notifications from '../database/repositories/notification.repository';
import type { NotificationType } from '../database/repositories/notification.repository';
import { AppError } from '../utils/AppError';
import { emitToUser } from '../sockets/io';

export interface NotifyInput {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string | null;
  link?: string | null;
}

/** Saves the notification first (so it survives logout), then pushes it live to any open tab. */
export async function notifyUser(input: NotifyInput, d: Db = db): Promise<notifications.NotificationDto> {
  const saved = await notifications.insertNotification(
    { userId: input.userId, type: input.type, title: input.title, body: input.body ?? null, link: input.link ?? null },
    d,
  );
  emitToUser(input.userId, 'notification:new', saved);
  return saved;
}

/** A failed notification must never break the action that caused it. */
export async function safely(label: string, work: () => Promise<void>): Promise<void> {
  try {
    await work();
  } catch (error) {
    logger.error({ err: error, label }, 'Notification could not be delivered');
  }
}

export const listMine = (userId: string, limit: number, unreadOnly: boolean) =>
  notifications.listForUser(userId, Math.min(Math.max(limit, 1), 100), unreadOnly);

export const unreadCountFor = (userId: string) => notifications.unreadCount(userId);

export async function markOne(userId: string, id: string): Promise<void> {
  if (!(await notifications.markRead(userId, id))) throw AppError.notFound('Notification not found');
}

export const markAll = (userId: string) => notifications.markAllRead(userId);