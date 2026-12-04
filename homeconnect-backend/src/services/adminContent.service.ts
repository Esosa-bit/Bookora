import { withTransaction } from '../database/pool';
import * as content from '../database/repositories/adminContent.repository';
import { emitToUser } from '../sockets/io';
import { AppError } from '../utils/AppError';
import type { z } from 'zod';
import type { announcementSchema, categorySchema, faqSchema, serviceSchema, settingsSchema } from '../validators/admin.validators';
import { logActivity } from './activity.service';

type Admin = { adminId: string };
const log = (adminId: string, action: string, entityType: string, entityId: string | number, details: Record<string, unknown> = {}) =>
  logActivity({ actorId: adminId, actorRole: 'admin', action, entityType, entityId: String(entityId), details });

/** A duplicate name or slug is a normal mistake, not a crash. */
function uniqueOr<T>(error: unknown, message: string): T {
  if ((error as { code?: string }).code === '23505') throw AppError.conflict(message);
  throw error;
}

// ---------- Catalogue ----------

export const getCatalog = () => content.listCatalogForAdmin();

export async function createCategory({ adminId }: Admin, input: z.infer<typeof categorySchema>) {
  try {
    const id = await content.insertCategory(input);
    await log(adminId, 'category.created', 'category', id, { name: input.name });
    return { id };
  } catch (error) {
    return uniqueOr(error, 'A category with that name or web name already exists');
  }
}

export async function updateCategory({ adminId }: Admin, id: number, input: z.infer<typeof categorySchema>) {
  try {
    if (!(await content.updateCategory(id, input))) throw AppError.notFound('Category not found');
  } catch (error) {
    if (error instanceof AppError) throw error;
    uniqueOr(error, 'A category with that name or web name already exists');
  }
  await log(adminId, 'category.updated', 'category', id, { isActive: input.isActive });
}

export async function createService({ adminId }: Admin, input: z.infer<typeof serviceSchema>) {
  try {
    const id = await content.insertService(input);
    await log(adminId, 'service.created', 'service', id, { name: input.name });
    return { id };
  } catch (error) {
    if ((error as { code?: string }).code === '23503') throw AppError.badRequest('That category does not exist');
    return uniqueOr(error, 'That category already has a service with this name');
  }
}

export async function updateService({ adminId }: Admin, id: number, input: z.infer<typeof serviceSchema>) {
  try {
    if (!(await content.updateService(id, input))) throw AppError.notFound('Service not found');
  } catch (error) {
    if (error instanceof AppError) throw error;
    uniqueOr(error, 'That category already has a service with this name');
  }
  await log(adminId, 'service.updated', 'service', id, { isActive: input.isActive });
}

// ---------- Locations ----------

export const listStates = () => content.listStatesForAdmin();
export const listLgas = (stateId: number) => content.listLgasForAdmin(stateId);

export async function setStateActive({ adminId }: Admin, id: number, isActive: boolean) {
  if (!(await content.setStateActive(id, isActive))) throw AppError.notFound('State not found');
  await log(adminId, isActive ? 'state.enabled' : 'state.disabled', 'state', id);
}

export async function setLgaActive({ adminId }: Admin, id: number, isActive: boolean) {
  if (!(await content.setLgaActive(id, isActive))) throw AppError.notFound('LGA not found');
  await log(adminId, isActive ? 'lga.enabled' : 'lga.disabled', 'lga', id);
}

export async function addNeighbourhood({ adminId }: Admin, lgaId: number, name: string) {
  try {
    await content.insertNeighbourhood(lgaId, name);
  } catch (error) {
    if ((error as { code?: string }).code === '23503') throw AppError.badRequest('That LGA does not exist');
    uniqueOr(error, 'That neighbourhood is already listed');
  }
  await log(adminId, 'neighbourhood.added', 'lga', lgaId, { name });
}

export async function removeNeighbourhood({ adminId }: Admin, id: number) {
  if (!(await content.deleteNeighbourhood(id))) throw AppError.notFound('Neighbourhood not found');
  await log(adminId, 'neighbourhood.removed', 'neighbourhood', id);
}

// ---------- FAQs ----------

export const listFaqs = (publishedOnly: boolean) => content.listFaqs(publishedOnly);

export async function createFaq({ adminId }: Admin, input: z.infer<typeof faqSchema>) {
  const id = await content.insertFaq(input);
  await log(adminId, 'faq.created', 'faq', id);
  return { id };
}

export async function updateFaq({ adminId }: Admin, id: number, input: z.infer<typeof faqSchema>) {
  if (!(await content.updateFaq(id, input))) throw AppError.notFound('FAQ not found');
  await log(adminId, 'faq.updated', 'faq', id);
}

export async function deleteFaq({ adminId }: Admin, id: number) {
  if (!(await content.deleteFaq(id))) throw AppError.notFound('FAQ not found');
  await log(adminId, 'faq.deleted', 'faq', id);
}

// ---------- Settings ----------

const SETTING_KEYS = { siteName: 'site_name', supportEmail: 'support_email', supportPhone: 'support_phone', officeAddress: 'office_address' } as const;

export async function getSettings() {
  const all = await content.getSettings();
  return {
    siteName: all.site_name ?? 'Bookora',
    supportEmail: all.support_email ?? '',
    supportPhone: all.support_phone ?? '',
    officeAddress: all.office_address ?? '',
  };
}

export async function updateSettings({ adminId }: Admin, input: z.infer<typeof settingsSchema>) {
  await withTransaction(async (tx) => {
    for (const [field, key] of Object.entries(SETTING_KEYS)) {
      await content.upsertSetting(key, input[field as keyof typeof SETTING_KEYS], adminId, tx);
    }
  });
  await log(adminId, 'settings.updated', 'settings', 'platform');
  return getSettings();
}

// ---------- Announcements ----------

export const listAnnouncements = () => content.listAnnouncements();

export async function announce({ adminId }: Admin, input: z.infer<typeof announcementSchema>) {
  const roles = input.audience === 'customers' ? ['customer'] : input.audience === 'businesses' ? ['business'] : ['customer', 'business'];

  const delivered = await withTransaction(async (tx) => {
    const rows = await content.broadcast({ title: input.title, body: input.body, roles }, tx);
    await content.insertAnnouncement({ title: input.title, body: input.body, audience: input.audience, createdBy: adminId, recipientCount: rows.length }, tx);
    return rows;
  });

  // Anyone online sees it immediately. Everyone else sees it in their notifications.
  for (const row of delivered) {
    emitToUser(row.userId, 'notification:new', {
      id: row.id, type: 'announcement', title: input.title, body: input.body, link: null, readAt: null, createdAt: row.createdAt,
    });
  }
  await log(adminId, 'announcement.sent', 'announcement', 'broadcast', { audience: input.audience, recipients: delivered.length });
  return { recipientCount: delivered.length };
}