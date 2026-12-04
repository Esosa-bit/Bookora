import type { RequestHandler } from 'express';
import * as service from '../services/business.service';
import * as verification from '../services/verification.service';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/AppError';
import { requireUserId } from '../utils/requestUser';
import { parseUuid } from '../validators/common.validators';
import { submitVerificationSchema, uploadDocumentSchema } from '../validators/verification.validators';

export const getOwn: RequestHandler = async (req, res) => {
  sendSuccess(res, { business: await service.getOwnBusiness(requireUserId(req)) });
};

export const updateOwn: RequestHandler = async (req, res) => {
  const { business, coverageReset } = await service.updateOwnBusiness(requireUserId(req), req.body);
  sendSuccess(res, { business, coverageReset });
};

export const updateCoverage: RequestHandler = async (req, res) => {
  sendSuccess(res, { business: await service.updateCoverage(requireUserId(req), req.body) });
};

export const uploadLogo: RequestHandler = async (req, res) => {
  if (!req.file) throw AppError.badRequest('Choose an image to upload');
  sendSuccess(res, { business: await service.uploadLogo(requireUserId(req), req.file) });
};

export const getPublic: RequestHandler = async (req, res) => {
  sendSuccess(res, { business: await service.getPublicBusiness(parseUuid(req.params.id)) });
};

// ----- Verification (business side) -----

export const getVerification: RequestHandler = async (req, res) => {
  sendSuccess(res, await verification.getStatus(requireUserId(req)));
};

export const uploadVerificationDocument: RequestHandler = async (req, res) => {
  if (!req.file) throw AppError.badRequest('Choose a file to upload');
  const { docType } = uploadDocumentSchema.parse(req.body);
  sendSuccess(res, await verification.uploadDocument(requireUserId(req), docType, req.file), { status: 201 });
};

export const deleteVerificationDocument: RequestHandler = async (req, res) => {
  sendSuccess(res, await verification.deleteDocument(requireUserId(req), parseUuid(req.params.id)));
};

export const submitVerification: RequestHandler = async (req, res) => {
  const { note } = submitVerificationSchema.parse(req.body ?? {});
  sendSuccess(res, await verification.submit(requireUserId(req), note));
};