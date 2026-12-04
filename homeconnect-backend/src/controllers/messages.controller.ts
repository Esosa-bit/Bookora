import type { Request, RequestHandler } from 'express';
import { z } from 'zod';
import type { Side } from '../database/repositories/conversation.repository';
import * as service from '../services/messaging.service';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/AppError';
import { requireUserId } from '../utils/requestUser';
import { parseUuid } from '../validators/common.validators';

/** These routes are only open to customers and businesses, so the role IS the side. */
function sideOf(req: Request): Side {
  if (req.user?.role === 'customer' || req.user?.role === 'business') return req.user.role;
  throw AppError.forbidden();
}

const beforeCursor = z.coerce.number().int().positive().optional();

export const listConversations: RequestHandler = async (req, res) => {
  sendSuccess(res, { conversations: await service.listConversations(requireUserId(req), sideOf(req)) });
};

export const unreadCount: RequestHandler = async (req, res) => {
  sendSuccess(res, await service.unreadCount(requireUserId(req), sideOf(req)));
};

export const startWithBusiness: RequestHandler = async (req, res) => {
  const { businessId, requestId } = req.body;
  if (sideOf(req) !== 'customer') throw AppError.forbidden('Only customers can start a conversation this way');
  sendSuccess(res, await service.startWithBusiness(requireUserId(req), businessId, requestId), { status: 201 });
};

export const startAboutRequest: RequestHandler = async (req, res) => {
  if (sideOf(req) !== 'business') throw AppError.forbidden('Only businesses can start a conversation about a request');
  sendSuccess(res, await service.startAboutRequest(requireUserId(req), req.body.requestId), { status: 201 });
};

export const thread: RequestHandler = async (req, res) => {
  const before = beforeCursor.parse(req.query.before || undefined) ?? null;
  sendSuccess(res, await service.getThread(requireUserId(req), sideOf(req), parseUuid(req.params.id), before));
};

export const send: RequestHandler = async (req, res) => {
  const message = await service.sendMessage(requireUserId(req), sideOf(req), parseUuid(req.params.id), req.body);
  sendSuccess(res, { message }, { status: 201 });
};

export const markRead: RequestHandler = async (req, res) => {
  await service.markRead(requireUserId(req), sideOf(req), parseUuid(req.params.id));
  sendSuccess(res, { message: 'Marked as read' });
};