import type { RequestHandler } from 'express';
import { z } from 'zod';
import * as service from '../services/review.service';
import { sendSuccess } from '../utils/apiResponse';
import { requireUserId } from '../utils/requestUser';
import { parseUuid } from '../validators/common.validators';

const pageQuery = z.coerce.number().int().min(1).max(10_000).default(1);

// ----- customer -----
export const myReviews: RequestHandler = async (req, res) => {
  sendSuccess(res, await service.myReviews(requireUserId(req)));
};

export const reviewForBooking: RequestHandler = async (req, res) => {
  sendSuccess(res, { review: await service.reviewForBooking(requireUserId(req), parseUuid(req.params.id)) });
};

export const submit: RequestHandler = async (req, res) => {
  sendSuccess(res, { review: await service.submit(requireUserId(req), parseUuid(req.params.id), req.body) }, { status: 201 });
};

// ----- business -----
export const businessReviews: RequestHandler = async (req, res) => {
  sendSuccess(res, { reviews: await service.businessReviews(requireUserId(req)) });
};

export const respond: RequestHandler = async (req, res) => {
  await service.respond(requireUserId(req), parseUuid(req.params.id), req.body.body);
  sendSuccess(res, { message: 'Reply posted' }, { status: 201 });
};

export const report: RequestHandler = async (req, res) => {
  await service.report(requireUserId(req), parseUuid(req.params.id), req.body.reason);
  sendSuccess(res, { message: 'Report sent to our team' }, { status: 201 });
};

// ----- public -----
export const publicReviews: RequestHandler = async (req, res) => {
  const page = pageQuery.parse(req.query.page || undefined);
  const { meta, ...data } = await service.publicReviews(parseUuid(req.params.id), page);
  sendSuccess(res, data, { meta });
};