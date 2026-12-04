import type { RequestHandler } from 'express';
import { z } from 'zod';
import * as service from '../services/notification.service';
import { sendSuccess } from '../utils/apiResponse';
import { requireUserId } from '../utils/requestUser';
import { parseUuid } from '../validators/common.validators';

const listQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  unreadOnly: z.enum(['true', 'false']).default('false'),
});

export const list: RequestHandler = async (req, res) => {
  const query = listQuery.parse({ limit: req.query.limit || undefined, unreadOnly: req.query.unreadOnly || undefined });
  const userId = requireUserId(req);
  const [notifications, unreadCount] = await Promise.all([
    service.listMine(userId, query.limit, query.unreadOnly === 'true'),
    service.unreadCountFor(userId),
  ]);
  sendSuccess(res, { notifications, unreadCount });
};

export const unreadCount: RequestHandler = async (req, res) => {
  sendSuccess(res, { unread: await service.unreadCountFor(requireUserId(req)) });
};

export const markRead: RequestHandler = async (req, res) => {
  await service.markOne(requireUserId(req), parseUuid(req.params.id));
  sendSuccess(res, { message: 'Marked as read' });
};

export const markAllRead: RequestHandler = async (req, res) => {
  sendSuccess(res, { updated: await service.markAll(requireUserId(req)) });
};