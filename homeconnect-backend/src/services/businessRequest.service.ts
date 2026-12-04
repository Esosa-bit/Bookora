import * as businesses from '../database/repositories/business.repository';
import * as quotations from '../database/repositories/quotation.repository';
import * as requests from '../database/repositories/request.repository';
import { AppError } from '../utils/AppError';
import { withMediaUrls } from './request.service';

async function requireBusiness(userId: string) {
  const business = await businesses.findByUserId(userId);
  if (!business) throw AppError.notFound('Business profile not found');
  return business;
}

export async function list(userId: string) {
  const business = await requireBusiness(userId);
  return requests.listBusinessRequests(business.id);
}

export async function get(userId: string, requestId: string) {
  const business = await requireBusiness(userId);
  // Only a business the request was sent to can open it. Anyone else gets "not found".
  const request = await requests.findBusinessRequest(business.id, requestId);
  if (!request) throw AppError.notFound('Request not found');

  const [media, quotation] = await Promise.all([
    requests.listMedia(requestId),
    quotations.findForBusiness(requestId, business.id),
  ]);
  return { request, media: withMediaUrls(media), quotation };
}

export async function decline(userId: string, requestId: string, reason: string | undefined): Promise<void> {
  const business = await requireBusiness(userId);
  const recipient = await requests.findRecipient(requestId, business.id);
  if (!recipient) throw AppError.notFound('Request not found');
  if (recipient.status === 'quoted') throw AppError.conflict('You already sent a quotation. Withdraw it first.');
  await requests.setRecipientStatus(requestId, business.id, 'declined', reason ? reason : null);
}