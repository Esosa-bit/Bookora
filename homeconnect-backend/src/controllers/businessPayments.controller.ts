import type { RequestHandler } from 'express';
import * as payment from '../services/payment.service';
import * as payout from '../services/payout.service';
import { sendSuccess } from '../utils/apiResponse';
import { requireUserId } from '../utils/requestUser';

export const earnings: RequestHandler = async (req, res) => {
  sendSuccess(res, await payment.getEarnings(requireUserId(req)));
};

export const payoutStatus: RequestHandler = async (req, res) => {
  sendSuccess(res, await payout.getStatus(requireUserId(req)));
};

export const banks: RequestHandler = async (_req, res) => {
  sendSuccess(res, { banks: await payout.getBanks() });
};

export const resolveAccount: RequestHandler = async (req, res) => {
  sendSuccess(res, await payout.resolve(requireUserId(req), req.body));
};

export const savePayout: RequestHandler = async (req, res) => {
  sendSuccess(res, await payout.save(requireUserId(req), req.body));
};