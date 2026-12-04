import type { RequestHandler } from 'express';
import * as service from '../services/catalog.service';
import { sendSuccess } from '../utils/apiResponse';

export const catalog: RequestHandler = async (_req, res) => {
  res.set('Cache-Control', 'no-store'); // avoid serving the previous HomeConnect catalogue after the rebrand
  sendSuccess(res, { categories: await service.getCatalog() });
};