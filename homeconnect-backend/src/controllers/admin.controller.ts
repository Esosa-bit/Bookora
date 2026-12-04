import type { RequestHandler } from 'express';
import { z } from 'zod';
import * as verification from '../services/verification.service';
import { sendSuccess } from '../utils/apiResponse';
import { requireUserId } from '../utils/requestUser';
import { parseUuid } from '../validators/common.validators';

const statusQuery = z.enum(['pending', 'approved', 'rejected']).default('pending');

export const listVerificationRequests: RequestHandler = async (req, res) => {
  const status = statusQuery.parse(req.query.status);
  sendSuccess(res, { requests: await verification.listRequests(status) });
};

export const getVerificationRequest: RequestHandler = async (req, res) => {
  sendSuccess(res, await verification.getRequestDetail(parseUuid(req.params.id)));
};

export const getDocumentUrl: RequestHandler = async (req, res) => {
  sendSuccess(res, await verification.getDocumentUrl(requireUserId(req), parseUuid(req.params.id)));
};

export const reviewVerificationRequest: RequestHandler = async (req, res) => {
  await verification.reviewRequest(parseUuid(req.params.id), requireUserId(req), req.body);
  sendSuccess(res, { message: 'Review recorded' });
};