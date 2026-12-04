import type { Request, RequestHandler } from 'express';
import { z } from 'zod';
import * as content from '../services/adminContent.service';
import * as directory from '../services/adminDirectory.service';
import * as growth from '../services/growth.service';
import * as support from '../services/support.service';
import { sendSuccess } from '../utils/apiResponse';
import { requireUserId } from '../utils/requestUser';
import { parseIntId, parseUuid } from '../validators/common.validators';
import { listQuerySchema, reportQuerySchema } from '../validators/admin.validators';
import { ticketStatusSchema } from '../validators/support.validators';
import * as locationService from '../services/location.service';

const blank = (value: unknown) => (value === '' ? undefined : value);

function listInput(req: Request) {
  const parsed = listQuerySchema.parse({
    q: blank(req.query.q),
    status: blank(req.query.status),
    page: blank(req.query.page),
    pageSize: blank(req.query.pageSize),
  });
  const verification = typeof req.query.verification === 'string' && req.query.verification ? req.query.verification : undefined;
  return { ...parsed, verification };
}

const admin = (req: Request) => ({ adminId: requireUserId(req) });

// ----- overview, reports -----
export const overview: RequestHandler = async (_req, res) => {
  sendSuccess(res, await directory.overview());
};
export const reports: RequestHandler = async (req, res) => {
  const { days } = reportQuerySchema.parse({ days: blank(req.query.days) });
  sendSuccess(res, await directory.reports(days));
};

// ----- customers and businesses -----
export const listCustomers: RequestHandler = async (req, res) => {
  const { meta, ...data } = await directory.listUsers('customer', listInput(req));
  sendSuccess(res, data, { meta });
};
export const listBusinesses: RequestHandler = async (req, res) => {
  const { meta, ...data } = await directory.listUsers('business', listInput(req));
  sendSuccess(res, data, { meta });
};
export const suspendUser: RequestHandler = async (req, res) => {
  await directory.setUserStatus(requireUserId(req), parseUuid(req.params.id), 'suspended', req.body.reason);
  sendSuccess(res, { message: 'Account suspended' });
};
export const reactivateUser: RequestHandler = async (req, res) => {
  await directory.setUserStatus(requireUserId(req), parseUuid(req.params.id), 'active');
  sendSuccess(res, { message: 'Account reactivated' });
};
export const suspendVerification: RequestHandler = async (req, res) => {
  await directory.suspendVerification(requireUserId(req), parseUuid(req.params.id));
  sendSuccess(res, { message: 'Verification suspended and badges removed' });
};
export const resetVerification: RequestHandler = async (req, res) => {
  await directory.resetVerification(requireUserId(req), parseUuid(req.params.id));
  sendSuccess(res, { message: 'Verification reset. The business can submit again.' });
};

// ----- bookings and quotations (read-only) -----
export const listBookings: RequestHandler = async (req, res) => {
  const { meta, ...data } = await directory.listBookings(listInput(req));
  sendSuccess(res, data, { meta });
};
export const listQuotations: RequestHandler = async (req, res) => {
  const { meta, ...data } = await directory.listQuotations(listInput(req));
  sendSuccess(res, data, { meta });
};

// ----- catalogue -----
export const getCatalog: RequestHandler = async (_req, res) => {
  sendSuccess(res, { categories: await content.getCatalog() });
};
export const createCategory: RequestHandler = async (req, res) => {
  sendSuccess(res, await content.createCategory(admin(req), req.body), { status: 201 });
};
export const updateCategory: RequestHandler = async (req, res) => {
  await content.updateCategory(admin(req), parseIntId(req.params.id), req.body);
  sendSuccess(res, { message: 'Category updated' });
};
export const createService: RequestHandler = async (req, res) => {
  sendSuccess(res, await content.createService(admin(req), req.body), { status: 201 });
};
export const updateService: RequestHandler = async (req, res) => {
  await content.updateService(admin(req), parseIntId(req.params.id), req.body);
  sendSuccess(res, { message: 'Service updated' });
};

// ----- locations -----
export const listStates: RequestHandler = async (_req, res) => {
  sendSuccess(res, { states: await content.listStates() });
};
export const listLgas: RequestHandler = async (req, res) => {
  sendSuccess(res, { lgas: await content.listLgas(parseIntId(req.params.id)) });
};
export const setStateActive: RequestHandler = async (req, res) => {
  await content.setStateActive(admin(req), parseIntId(req.params.id), req.body.isActive);
  sendSuccess(res, { message: 'State updated' });
};
export const setLgaActive: RequestHandler = async (req, res) => {
  await content.setLgaActive(admin(req), parseIntId(req.params.id), req.body.isActive);
  sendSuccess(res, { message: 'LGA updated' });
};
export const addNeighbourhood: RequestHandler = async (req, res) => {
  await content.addNeighbourhood(admin(req), req.body.lgaId, req.body.name);
  sendSuccess(res, { message: 'Neighbourhood added' }, { status: 201 });
};
export const removeNeighbourhood: RequestHandler = async (req, res) => {
  await content.removeNeighbourhood(admin(req), parseIntId(req.params.id));
  sendSuccess(res, { message: 'Neighbourhood removed' });
};

// ----- FAQs, settings, announcements -----
export const listFaqs: RequestHandler = async (_req, res) => {
  sendSuccess(res, { faqs: await content.listFaqs(false) });
};
export const createFaq: RequestHandler = async (req, res) => {
  sendSuccess(res, await content.createFaq(admin(req), req.body), { status: 201 });
};
export const updateFaq: RequestHandler = async (req, res) => {
  await content.updateFaq(admin(req), parseIntId(req.params.id), req.body);
  sendSuccess(res, { message: 'FAQ updated' });
};
export const deleteFaq: RequestHandler = async (req, res) => {
  await content.deleteFaq(admin(req), parseIntId(req.params.id));
  sendSuccess(res, { message: 'FAQ deleted' });
};
export const getSettings: RequestHandler = async (_req, res) => {
  sendSuccess(res, { settings: await content.getSettings() });
};
export const updateSettings: RequestHandler = async (req, res) => {
  sendSuccess(res, { settings: await content.updateSettings(admin(req), req.body) });
};
export const listAnnouncements: RequestHandler = async (_req, res) => {
  sendSuccess(res, { announcements: await content.listAnnouncements() });
};
export const announce: RequestHandler = async (req, res) => {
  sendSuccess(res, await content.announce(admin(req), req.body), { status: 201 });
};

// ----- plans and featured listings -----
export const listPlans: RequestHandler = async (_req, res) => {
  sendSuccess(res, { plans: await growth.listPlans(false) });
};
export const updatePlan: RequestHandler = async (req, res) => {
  await growth.updatePlan(requireUserId(req), parseIntId(req.params.id), req.body);
  sendSuccess(res, { message: 'Plan updated' });
};
export const assignPlan: RequestHandler = async (req, res) => {
  await growth.assignPlan(requireUserId(req), parseUuid(req.params.id), req.body.planId);
  sendSuccess(res, { message: 'Plan assigned' });
};
export const listFeatured: RequestHandler = async (_req, res) => {
  sendSuccess(res, { featured: await growth.listFeatured() });
};
export const createFeatured: RequestHandler = async (req, res) => {
  sendSuccess(res, await growth.createFeatured(requireUserId(req), req.body), { status: 201 });
};
export const deleteFeatured: RequestHandler = async (req, res) => {
  await growth.deleteFeatured(requireUserId(req), parseUuid(req.params.id));
  sendSuccess(res, { message: 'Featured listing removed' });
};

// ----- support (admin side) -----
const ticketList = z.object({ status: z.enum(['open', 'in_progress', 'closed']).optional(), page: z.coerce.number().int().min(1).max(10_000).default(1) });

export const listTickets: RequestHandler = async (req, res) => {
  const q = ticketList.parse({ status: blank(req.query.status), page: blank(req.query.page) });
  const { meta, ...data } = await support.adminList(q.status, q.page);
  sendSuccess(res, data, { meta });
};
export const ticketDetail: RequestHandler = async (req, res) => {
  sendSuccess(res, await support.adminDetail(parseUuid(req.params.id)));
};
export const ticketReply: RequestHandler = async (req, res) => {
  sendSuccess(res, await support.adminReply(requireUserId(req), parseUuid(req.params.id), req.body.body), { status: 201 });
};
export const ticketStatus: RequestHandler = async (req, res) => {
  const { status } = ticketStatusSchema.parse(req.body);
  await support.setStatus(requireUserId(req), parseUuid(req.params.id), status);
  sendSuccess(res, { message: 'Ticket updated' });
};
export const listNeighbourhoods: RequestHandler = async (req, res) => {
  sendSuccess(res, { neighbourhoods: await locationService.getNeighbourhoods(parseIntId(req.params.id)) });
}