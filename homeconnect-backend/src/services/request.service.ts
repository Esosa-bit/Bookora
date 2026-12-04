import { withTransaction } from '../database/pool';
import * as catalog from '../database/repositories/catalog.repository';
import * as customers from '../database/repositories/customer.repository';
import * as quotations from '../database/repositories/quotation.repository';
import * as requests from '../database/repositories/request.repository';
import { AppError } from '../utils/AppError';
import { detectMedia } from '../utils/fileValidation';
import type { CreateRequestInput } from '../validators/request.validators';
import { assertStorageConfigured, deletePrivateMedia, signedMediaUrl, uploadPrivateMedia } from './storage.service';
import { onRequestCreated } from './events.service';

export const MAX_RECIPIENTS = 20;
const MAX_IMAGES = 6;
const MAX_VIDEOS = 1;
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** Turns stored media rows into what the browser may see: a signed link, never the storage id. */
export function withMediaUrls(media: requests.MediaRow[]) {
  return media.map((m) => ({
    id: m.id,
    kind: m.kind,
    mimeType: m.mimeType,
    sizeBytes: m.sizeBytes,
    url: signedMediaUrl(m.storagePublicId, m.kind, m.storageFormat),
  }));
}

export async function createRequest(customerId: string, input: CreateRequestInput) {
  if (!(await catalog.findActiveService(input.serviceId))) throw AppError.badRequest('That service does not exist');

  const address = await customers.findAddress(customerId, input.addressId);
  if (!address) throw AppError.badRequest('Choose one of your saved addresses');

   const created = await withTransaction(async (tx) => {
    const id = await requests.insertRequest(
      {
        customerId,
        serviceId: input.serviceId,
        title: input.title,
        description: input.description,
        addressId: address.id,
        // copied, so later edits to the address never change this request
        stateId: address.stateId,
        lgaId: address.lgaId,
        neighbourhood: address.neighbourhood,
        streetAddress: address.streetAddress,
        landmark: address.landmark,
        preferredDate: input.preferredDate,
        preferredTime: input.preferredTime,
        budgetMinKobo: input.budgetMinKobo,
        budgetMaxKobo: input.budgetMaxKobo,
        budgetFlexible: input.budgetFlexible,
        isEmergency: input.isEmergency,
        targetBusinessId: input.targetBusinessId,
      },
      tx,
    );

    const recipientCount = await requests.insertMatchingRecipients(
      {
        requestId: id,
        serviceId: input.serviceId,
        stateId: address.stateId,
        lgaId: address.lgaId,
        emergency: input.isEmergency,
        targetBusinessId: input.targetBusinessId,
        limit: MAX_RECIPIENTS,
      },
      tx,
    );

    if (input.targetBusinessId && recipientCount === 0) {
      // throwing rolls the whole request back
      throw AppError.badRequest(
        input.isEmergency
          ? 'That business does not offer this service in your area, or does not take emergency jobs.'
          : 'That business does not offer this service in your area.',
      );
    }
        return { id, recipientCount };
  });

  if (created.recipientCount > 0) void onRequestCreated(created.id);
  return created;
}

export const listMine = (customerId: string) => requests.listCustomerRequests(customerId);

export async function getMine(customerId: string, id: string) {
  const request = await requests.findCustomerRequest(customerId, id);
  if (!request) throw AppError.notFound('Request not found');
  const [media, quotes] = await Promise.all([requests.listMedia(id), quotations.listForCustomerRequest(id)]);
  return { request, media: withMediaUrls(media), quotations: quotes };
}

async function requireOpenOwnRequest(customerId: string, id: string) {
  const request = await requests.findCustomerRequest(customerId, id);
  if (!request) throw AppError.notFound('Request not found');
  if (request.status !== 'open') throw AppError.conflict('This request is no longer open');
  return request;
}

export async function uploadMedia(
  customerId: string,
  requestId: string,
  file: { buffer: Buffer; size: number },
) {
  assertStorageConfigured();
  await requireOpenOwnRequest(customerId, requestId);

  const detected = detectMedia(file.buffer);
  if (!detected) throw AppError.badRequest('Use a JPG, PNG or WebP photo, or an MP4, MOV or WebM video');
  if (detected.kind === 'image' && file.size > IMAGE_MAX_BYTES) throw AppError.badRequest('Photos must be under 5 MB');

  const counts = await requests.countMediaByKind(requestId);
  if (detected.kind === 'image' && counts.image >= MAX_IMAGES) throw AppError.badRequest(`You can attach up to ${MAX_IMAGES} photos`);
  if (detected.kind === 'video' && counts.video >= MAX_VIDEOS) throw AppError.badRequest('You can attach one video');

  const stored = await uploadPrivateMedia(file.buffer, `requests/${requestId}`, detected.kind);
  try {
    await requests.insertMedia({
      requestId,
      kind: detected.kind,
      mimeType: detected.mime,
      sizeBytes: file.size,
      publicId: stored.publicId,
      format: stored.format,
    });
  } catch (error) {
    await deletePrivateMedia(stored.publicId, detected.kind); // no orphan files
    throw error;
  }
  return withMediaUrls(await requests.listMedia(requestId));
}

export async function deleteMedia(customerId: string, requestId: string, mediaId: string) {
  await requireOpenOwnRequest(customerId, requestId);
  const media = await requests.findMedia(requestId, mediaId);
  if (!media) throw AppError.notFound('File not found');
  await requests.deleteMedia(media.id);
  await deletePrivateMedia(media.storagePublicId, media.kind);
  return withMediaUrls(await requests.listMedia(requestId));
}

export async function cancelRequest(customerId: string, id: string): Promise<void> {
  await withTransaction(async (tx) => {
    const locked = await requests.lockRequest(id, tx);
    if (!locked || locked.customerId !== customerId) throw AppError.notFound('Request not found');
    if (locked.status !== 'open') throw AppError.conflict('Only an open request can be cancelled');
    await requests.setRequestStatus(id, 'cancelled', tx);
    await quotations.rejectAllOpen(id, tx);
  });
}