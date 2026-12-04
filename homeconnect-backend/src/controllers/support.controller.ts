import type { RequestHandler } from 'express';
import * as content from '../services/adminContent.service';
import * as growth from '../services/growth.service';
import * as support from '../services/support.service';
import { sendSuccess } from '../utils/apiResponse';
import { requireUserId } from '../utils/requestUser';
import { parseUuid } from '../validators/common.validators';

export const createTicket: RequestHandler = async (req, res) => {
  sendSuccess(res, await support.create(requireUserId(req), req.body), { status: 201 });
};
export const myTickets: RequestHandler = async (req, res) => {
  sendSuccess(res, { tickets: await support.mine(requireUserId(req)) });
};
export const ticketDetail: RequestHandler = async (req, res) => {
  sendSuccess(res, await support.detail(requireUserId(req), parseUuid(req.params.id)));
};
export const ticketReply: RequestHandler = async (req, res) => {
  sendSuccess(res, await support.reply(requireUserId(req), parseUuid(req.params.id), req.body.body), { status: 201 });
};
export const contact: RequestHandler = async (req, res) => {
  sendSuccess(res, await support.contact(req.body), { status: 201 });
};

// ----- public information -----
export const publicFaqs: RequestHandler = async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=300');
  sendSuccess(res, { faqs: await content.listFaqs(true) });
};
export const publicSettings: RequestHandler = async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=300');
  sendSuccess(res, { settings: await content.getSettings() });
};

// ----- a business's own plan and promotions -----
export const businessSubscription: RequestHandler = async (req, res) => {
  sendSuccess(res, await growth.businessSubscription(requireUserId(req)));
};