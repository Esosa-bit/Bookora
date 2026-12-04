import type { RequestHandler } from 'express';
import * as service from '../services/payment.service';
import { sendSuccess } from '../utils/apiResponse';
import { requireUserId } from '../utils/requestUser';
import { parseUuid } from '../validators/common.validators';
import { verifyPaymentSchema } from '../validators/payment.validators';

export const bookingPayments: RequestHandler = async (req, res) => {
  sendSuccess(res, await service.getBookingPayments(requireUserId(req), parseUuid(req.params.id)));
};

export const initialize: RequestHandler = async (req, res) => {
  sendSuccess(res, await service.initializePayment(requireUserId(req), parseUuid(req.params.id), req.body), { status: 201 });
};

export const verify: RequestHandler = async (req, res) => {
  const { reference } = verifyPaymentSchema.parse(req.body);
  sendSuccess(res, { payment: await service.verifyForCustomer(requireUserId(req), reference) });
};

export const history: RequestHandler = async (req, res) => {
  sendSuccess(res, { payments: await service.listForCustomer(requireUserId(req)) });
};

export const receipt: RequestHandler = async (req, res) => {
  sendSuccess(res, { receipt: await service.getReceipt(requireUserId(req), parseUuid(req.params.id)) });
};