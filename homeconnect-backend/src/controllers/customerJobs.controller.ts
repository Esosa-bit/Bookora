import type { RequestHandler } from 'express';
import * as bookingService from '../services/booking.service';
import * as quotationService from '../services/quotation.service';
import * as requestService from '../services/request.service';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/AppError';
import { requireUserId } from '../utils/requestUser';
import { parseUuid } from '../validators/common.validators';

export const listRequests: RequestHandler = async (req, res) => {
  sendSuccess(res, { requests: await requestService.listMine(requireUserId(req)) });
};

export const getRequest: RequestHandler = async (req, res) => {
  sendSuccess(res, await requestService.getMine(requireUserId(req), parseUuid(req.params.id)));
};

export const createRequest: RequestHandler = async (req, res) => {
  sendSuccess(res, await requestService.createRequest(requireUserId(req), req.body), { status: 201 });
};

export const uploadMedia: RequestHandler = async (req, res) => {
  if (!req.file) throw AppError.badRequest('Choose a photo or video to upload');
  const media = await requestService.uploadMedia(requireUserId(req), parseUuid(req.params.id), req.file);
  sendSuccess(res, { media }, { status: 201 });
};

export const deleteMedia: RequestHandler = async (req, res) => {
  const media = await requestService.deleteMedia(
    requireUserId(req),
    parseUuid(req.params.id),
    parseUuid(req.params.mediaId),
  );
  sendSuccess(res, { media });
};

export const cancelRequest: RequestHandler = async (req, res) => {
  await requestService.cancelRequest(requireUserId(req), parseUuid(req.params.id));
  sendSuccess(res, { message: 'Request cancelled' });
};

export const acceptQuotation: RequestHandler = async (req, res) => {
  sendSuccess(res, await quotationService.accept(requireUserId(req), parseUuid(req.params.id)), { status: 201 });
};

export const rejectQuotation: RequestHandler = async (req, res) => {
  await quotationService.reject(requireUserId(req), parseUuid(req.params.id));
  sendSuccess(res, { message: 'Quotation rejected' });
};

export const listBookings: RequestHandler = async (req, res) => {
  sendSuccess(res, { bookings: await bookingService.listForCustomer(requireUserId(req)) });
};

export const getBooking: RequestHandler = async (req, res) => {
  sendSuccess(res, await bookingService.getForParticipant(requireUserId(req), 'customer', parseUuid(req.params.id)));
};

export const confirmBooking: RequestHandler = async (req, res) => {
  sendSuccess(res, await bookingService.confirmCompletion(requireUserId(req), parseUuid(req.params.id)));
};

export const cancelBooking: RequestHandler = async (req, res) => {
  sendSuccess(
    res,
    await bookingService.cancel(requireUserId(req), 'customer', parseUuid(req.params.id), req.body.reason),
  );
};