import type { RequestHandler } from 'express';
import * as service from '../services/search.service';
import { sendSuccess } from '../utils/apiResponse';
import { searchQuerySchema } from '../validators/search.validators';
import { getSponsored } from '../services/sponsored.service';

export const searchBusinesses: RequestHandler = async (req, res) => {
  const { results, meta } = await service.searchBusinesses(searchQuerySchema.parse(req.query));
  sendSuccess(res, { results }, { meta });
};
export const sponsored: RequestHandler = async (req, res) => {
  sendSuccess(res, { results: await getSponsored(searchQuerySchema.parse(req.query)) });
};