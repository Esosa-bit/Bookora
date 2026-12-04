import type { RequestHandler } from 'express';
import * as service from '../services/customer.service';
import { sendSuccess } from '../utils/apiResponse';
import { requireUserId } from '../utils/requestUser';
import { parseUuid } from '../validators/common.validators';

export const getProfile: RequestHandler = async (req, res) => {
  sendSuccess(res, { profile: await service.getProfile(requireUserId(req)) });
};

export const updateProfile: RequestHandler = async (req, res) => {
  sendSuccess(res, { profile: await service.updateProfile(requireUserId(req), req.body) });
};

export const listAddresses: RequestHandler = async (req, res) => {
  sendSuccess(res, { addresses: await service.listAddresses(requireUserId(req)) });
};

export const createAddress: RequestHandler = async (req, res) => {
  sendSuccess(res, { address: await service.createAddress(requireUserId(req), req.body) }, { status: 201 });
};

export const updateAddress: RequestHandler = async (req, res) => {
  const address = await service.updateAddress(requireUserId(req), parseUuid(req.params.id), req.body);
  sendSuccess(res, { address });
};

export const deleteAddress: RequestHandler = async (req, res) => {
  await service.deleteAddress(requireUserId(req), parseUuid(req.params.id));
  sendSuccess(res, { message: 'Address deleted' });
};