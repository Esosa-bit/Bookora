import * as businesses from '../database/repositories/business.repository';
import * as growth from '../database/repositories/growth.repository';
import { AppError } from '../utils/AppError';
import { lagosToday } from '../utils/date';
import type { z } from 'zod';
import type { featuredSchema, planSchema } from '../validators/admin.validators';
import { logActivity } from './activity.service';

const log = (adminId: string, action: string, entityType: string, entityId: string | number, details: Record<string, unknown> = {}) =>
  logActivity({ actorId: adminId, actorRole: 'admin', action, entityType, entityId: String(entityId), details });

export const listPlans = (activeOnly = false) => growth.listPlans(activeOnly);

export async function updatePlan(adminId: string, id: number, input: z.infer<typeof planSchema>) {
  if (!(await growth.updatePlan(id, input))) throw AppError.notFound('Plan not found');
  await log(adminId, 'plan.updated', 'plan', id, { priceKobo: input.priceKobo, featuredSlots: input.featuredSlots });
}

export async function assignPlan(adminId: string, businessId: string, planId: number) {
  if (!(await businesses.findById(businessId))) throw AppError.notFound('Business not found');
  const plans = await growth.listPlans(false);
  if (!plans.some((plan) => plan.id === planId)) throw AppError.badRequest('That plan does not exist');
  await growth.assignPlan(businessId, planId, adminId);
  await log(adminId, 'plan.assigned', 'business', businessId, { planId });
}

export const listFeatured = () => growth.listFeatured(lagosToday());

/** A business can only be featured as many times at once as its plan allows. */
export async function createFeatured(adminId: string, input: z.infer<typeof featuredSchema>) {
  if (!(await businesses.findById(input.businessId))) throw AppError.notFound('Business not found');
  if (input.endsOn < lagosToday()) throw AppError.badRequest('The end date has already passed');

  const plan = await growth.getBusinessPlan(input.businessId);
  const slots = plan?.featuredSlots ?? 0;
  if (slots === 0) throw AppError.badRequest(`The ${plan?.name ?? 'current'} plan does not include featured listings. Assign a higher plan first.`);
  if ((await growth.countOverlapping(input.businessId, input.startsOn, input.endsOn)) >= slots) {
    throw AppError.badRequest(`The ${plan?.name} plan allows ${slots} featured listing${slots === 1 ? '' : 's'} at a time, and those dates are already full.`);
  }

  const id = await growth.insertFeatured({ businessId: input.businessId, startsOn: input.startsOn, endsOn: input.endsOn, note: input.note ?? null, createdBy: adminId });
  await log(adminId, 'featured.created', 'business', input.businessId, { startsOn: input.startsOn, endsOn: input.endsOn });
  return { id };
}

export async function deleteFeatured(adminId: string, id: string) {
  if (!(await growth.deleteFeatured(id))) throw AppError.notFound('Featured listing not found');
  await log(adminId, 'featured.removed', 'featured_listing', id);
}

/** What a business sees on its "Subscription and promotions" page. */
export async function businessSubscription(userId: string) {
  const business = await businesses.findByUserId(userId);
  if (!business) throw AppError.notFound('Business profile not found');
  const [plan, plans, featured] = await Promise.all([
    growth.getBusinessPlan(business.id),
    growth.listPlans(true),
    growth.listFeaturedForBusiness(business.id, lagosToday()),
  ]);
  return { plan, plans, featured };
}