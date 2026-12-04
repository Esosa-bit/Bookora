import type { RequestHandler } from 'express';
import * as service from '../services/businessManage.service';
import { sendSuccess } from '../utils/apiResponse';
import { requireUserId } from '../utils/requestUser';
import { parseUuid } from '../validators/common.validators';

export const listServices: RequestHandler = async (req, res) => {
  sendSuccess(res, { services: await service.listServices(requireUserId(req)) });
};

export const createService: RequestHandler = async (req, res) => {
  sendSuccess(res, { service: await service.createService(requireUserId(req), req.body) }, { status: 201 });
};

export const updateService: RequestHandler = async (req, res) => {
  const updated = await service.updateService(requireUserId(req), parseUuid(req.params.id), req.body);
  sendSuccess(res, { service: updated });
};

export const deleteService: RequestHandler = async (req, res) => {
  await service.deleteService(requireUserId(req), parseUuid(req.params.id));
  sendSuccess(res, { message: 'Service removed' });
};

export const getAvailability: RequestHandler = async (req, res) => {
  sendSuccess(res, await service.getAvailability(requireUserId(req)));
};

export const updateAvailability: RequestHandler = async (req, res) => {
  sendSuccess(res, await service.updateAvailability(requireUserId(req), req.body));
};

export const addUnavailableDate: RequestHandler = async (req, res) => {
  sendSuccess(res, await service.addUnavailableDate(requireUserId(req), req.body), { status: 201 });
};

export const deleteUnavailableDate: RequestHandler = async (req, res) => {
  sendSuccess(res, await service.deleteUnavailableDate(requireUserId(req), parseUuid(req.params.id)));
};