import type { RequestHandler } from 'express';
import * as service from '../services/location.service';
import { sendSuccess } from '../utils/apiResponse';
import { parseIntId } from '../validators/common.validators';

// Location data almost never changes, so browsers may cache it for an hour.
const cache: RequestHandler = (_req, res, next) => {
  res.set('Cache-Control', 'public, max-age=3600');
  next();
};

export const states: RequestHandler[] = [
  cache,
  async (_req, res) => {
    sendSuccess(res, { states: await service.getStates() });
  },
];

export const lgas: RequestHandler[] = [
  cache,
  async (req, res) => {
    sendSuccess(res, { lgas: await service.getLgas(parseIntId(req.params.stateId)) });
  },
];

export const neighbourhoods: RequestHandler[] = [
  cache,
  async (req, res) => {
    sendSuccess(res, { neighbourhoods: await service.getNeighbourhoods(parseIntId(req.params.lgaId)) });
  },
];