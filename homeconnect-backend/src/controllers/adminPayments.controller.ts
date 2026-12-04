import type { RequestHandler } from 'express';
import { z } from 'zod';
import * as service from '../services/adminPayment.service';
import { sendSuccess } from '../utils/apiResponse';
import { requireUserId } from '../utils/requestUser';
import { parseUuid } from '../validators/common.validators';

const statusQuery = z.enum(['pending', 'success', 'failed', 'abandoned']).optional();

export const listPayments: RequestHandler = async (req, res) => {
  const status = statusQuery.parse(req.query.status || undefined) ?? null;
  sendSuccess(res, { payments: await service.listPayments(status) });
};

export const getCommission: RequestHandler = async (_req, res) => {
  sendSuccess(res, await service.getCommission());
};

export const setCommission: RequestHandler = async (req, res) => {
  sendSuccess(res, await service.setCommission(requireUserId(req), req.body));
};

export const recordRefund: RequestHandler = async (req, res) => {
  await service.recordRefund(requireUserId(req), parseUuid(req.params.id), req.body);
  sendSuccess(res, { message: 'Refund recorded' }, { status: 201 });
};