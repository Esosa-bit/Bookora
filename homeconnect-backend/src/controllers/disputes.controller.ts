import type { Request, RequestHandler } from 'express';
import * as service from '../services/dispute.service';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/AppError';
import { requireUserId } from '../utils/requestUser';
import { parseUuid } from '../validators/common.validators';

function partyRole(req: Request): 'customer' | 'business' {
  if (req.user?.role === 'customer' || req.user?.role === 'business') return req.user.role;
  throw AppError.forbidden();
}

export const list: RequestHandler = async (req, res) => {
  sendSuccess(res, { disputes: await service.listMine(requireUserId(req), partyRole(req)) });
};

export const open: RequestHandler = async (req, res) => {
  sendSuccess(res, await service.open(requireUserId(req), partyRole(req), req.body), { status: 201 });
};

export const detail: RequestHandler = async (req, res) => {
  sendSuccess(res, await service.detail(requireUserId(req), partyRole(req), parseUuid(req.params.id)));
};

export const message: RequestHandler = async (req, res) => {
  sendSuccess(res, await service.addMessage(requireUserId(req), partyRole(req), parseUuid(req.params.id), req.body.body), { status: 201 });
};

export const evidence: RequestHandler = async (req, res) => {
  if (!req.file) throw AppError.badRequest('Choose a file to upload');
  sendSuccess(res, await service.uploadEvidence(requireUserId(req), partyRole(req), parseUuid(req.params.id), req.file), { status: 201 });
};

export const evidenceUrl: RequestHandler = async (req, res) => {
  sendSuccess(res, await service.evidenceUrl(requireUserId(req), partyRole(req), parseUuid(req.params.id), parseUuid(req.params.evidenceId)));
};