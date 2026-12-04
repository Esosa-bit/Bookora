import type { RequestHandler } from 'express';
import { z } from 'zod';
import * as activity from '../services/activity.service';
import * as disputes from '../services/dispute.service';
import * as refunds from '../services/refund.service';
import * as reviews from '../services/review.service';
import { sendSuccess } from '../utils/apiResponse';
import { requireUserId } from '../utils/requestUser';
import { parseUuid } from '../validators/common.validators';
import { activityQuerySchema } from '../validators/admin.validators';

const page = z.coerce.number().int().min(1).max(10_000).default(1);
const reviewListQuery = z.object({ status: z.enum(['published', 'hidden']).optional(), reported: z.enum(['true', 'false']).optional(), page });
const disputeListQuery = z.object({ status: z.enum(['open', 'under_review', 'resolved']).optional(), page });

// ----- reviews -----
export const listReviews: RequestHandler = async (req, res) => {
  const q = reviewListQuery.parse({ status: req.query.status || undefined, reported: req.query.reported || undefined, page: req.query.page || undefined });
  const { meta, ...data } = await reviews.adminList({ status: q.status, reported: q.reported === 'true' }, q.page);
  sendSuccess(res, data, { meta });
};
export const reviewReports: RequestHandler = async (req, res) => {
  sendSuccess(res, { reports: await reviews.reportsFor(parseUuid(req.params.id)) });
};
export const hideReview: RequestHandler = async (req, res) => {
  await reviews.hide(requireUserId(req), parseUuid(req.params.id), req.body.reason);
  sendSuccess(res, { message: 'Review hidden' });
};
export const restoreReview: RequestHandler = async (req, res) => {
  await reviews.restore(requireUserId(req), parseUuid(req.params.id));
  sendSuccess(res, { message: 'Review restored' });
};
export const resolveReport: RequestHandler = async (req, res) => {
  await reviews.resolveReport(requireUserId(req), parseUuid(req.params.id), req.body.decision);
  sendSuccess(res, { message: 'Report decided' });
};

// ----- disputes -----
export const listDisputes: RequestHandler = async (req, res) => {
  const q = disputeListQuery.parse({ status: req.query.status || undefined, page: req.query.page || undefined });
  const { meta, ...data } = await disputes.adminList(q.status, q.page);
  sendSuccess(res, data, { meta });
};
export const disputeDetail: RequestHandler = async (req, res) => {
  sendSuccess(res, await disputes.detail(requireUserId(req), 'admin', parseUuid(req.params.id)));
};
export const assignDispute: RequestHandler = async (req, res) => {
  await disputes.assign(requireUserId(req), parseUuid(req.params.id));
  sendSuccess(res, { message: 'You are now reviewing this dispute' });
};
export const disputeMessage: RequestHandler = async (req, res) => {
  sendSuccess(res, await disputes.addMessage(requireUserId(req), 'admin', parseUuid(req.params.id), req.body.body), { status: 201 });
};
export const resolveDispute: RequestHandler = async (req, res) => {
  await disputes.resolve(requireUserId(req), parseUuid(req.params.id), req.body);
  sendSuccess(res, { message: 'Decision recorded' });
};
export const disputeEvidenceUrl: RequestHandler = async (req, res) => {
  sendSuccess(res, await disputes.evidenceUrl(requireUserId(req), 'admin', parseUuid(req.params.id), parseUuid(req.params.evidenceId)));
};

// ----- refunds -----
export const listRefunds: RequestHandler = async (req, res) => {
  sendSuccess(res, { refunds: await refunds.listForPayment(parseUuid(req.params.id)) });
};
export const initiateRefund: RequestHandler = async (req, res) => {
  sendSuccess(res, { refunds: await refunds.initiate(requireUserId(req), parseUuid(req.params.id), req.body) }, { status: 201 });
};

// ----- activity log -----
export const listActivity: RequestHandler = async (req, res) => {
  const q = activityQuerySchema.parse({ action: req.query.action || undefined, entityType: req.query.entityType || undefined, page: req.query.page || undefined });
  const { meta, ...data } = await activity.listActivity({ action: q.action, entityType: q.entityType }, q.page);
  sendSuccess(res, data, { meta });
};