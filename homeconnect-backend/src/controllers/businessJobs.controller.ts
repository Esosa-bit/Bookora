import type { RequestHandler } from 'express';
import * as bookingService from '../services/booking.service';
import * as businessRequestService from '../services/businessRequest.service';
import * as quotationService from '../services/quotation.service';
import { sendSuccess } from '../utils/apiResponse';
import { requireUserId } from '../utils/requestUser';
import { parseUuid } from '../validators/common.validators';

export const listRequests: RequestHandler = async (req, res) => {
  sendSuccess(res, { requests: await businessRequestService.list(requireUserId(req)) });
};

export const getRequest: RequestHandler = async (req, res) => {
  sendSuccess(res, await businessRequestService.get(requireUserId(req), parseUuid(req.params.id)));
};

export const declineRequest: RequestHandler = async (req, res) => {
  await businessRequestService.decline(requireUserId(req), parseUuid(req.params.id), req.body.reason);
  sendSuccess(res, { message: 'Request declined' });
};

export const submitQuotation: RequestHandler = async (req, res) => {
  const quotation = await quotationService.submit(requireUserId(req), parseUuid(req.params.id), req.body);
  sendSuccess(res, { quotation }, { status: 201 });
};

export const withdrawQuotation: RequestHandler = async (req, res) => {
  await quotationService.withdraw(requireUserId(req), parseUuid(req.params.id));
  sendSuccess(res, { message: 'Quotation withdrawn' });
};

export const listQuotations: RequestHandler = async (req, res) => {
  sendSuccess(res, { quotations: await quotationService.listForBusiness(requireUserId(req)) });
};

export const listBookings: RequestHandler = async (req, res) => {
  sendSuccess(res, { bookings: await bookingService.listForBusiness(requireUserId(req)) });
};

export const getBooking: RequestHandler = async (req, res) => {
  sendSuccess(res, await bookingService.getForParticipant(requireUserId(req), 'business', parseUuid(req.params.id)));
};

export const updateBookingStatus: RequestHandler = async (req, res) => {
  sendSuccess(res, await bookingService.updateStatus(requireUserId(req), parseUuid(req.params.id), req.body));
};

export const cancelBooking: RequestHandler = async (req, res) => {
  sendSuccess(
    res,
    await bookingService.cancel(requireUserId(req), 'business', parseUuid(req.params.id), req.body.reason),
  );
};