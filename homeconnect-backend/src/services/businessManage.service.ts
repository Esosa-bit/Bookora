import { withTransaction } from '../database/pool';
import * as businesses from '../database/repositories/business.repository';
import * as catalog from '../database/repositories/catalog.repository';
import * as owned from '../database/repositories/businessService.repository';
import { AppError } from '../utils/AppError';
import { lagosToday } from '../utils/date';
import { normalizePricing } from '../utils/pricing';
import type { AvailabilityInput, UnavailableDateInput } from '../validators/availability.validators';
import type { BusinessServiceInput } from '../validators/businessService.validators';

const MAX_SERVICES = 60;
const MAX_UNAVAILABLE_DATES = 200;

async function requireBusiness(userId: string) {
  const business = await businesses.findByUserId(userId);
  if (!business) throw AppError.notFound('Business profile not found');
  return business;
}

function toFields(input: BusinessServiceInput): owned.BusinessServiceFields {
  const price = normalizePricing(input.pricingType, input.priceMinKobo, input.priceMaxKobo);
  return {
    serviceId: input.serviceId,
    pricingType: input.pricingType,
    ...price,
    inspectionFeeKobo: input.inspectionFeeKobo,
    emergencyFeeKobo: input.emergencyFeeKobo,
    materialsIncluded: input.materialsIncluded,
    notes: input.notes ? input.notes : null,
    isActive: input.isActive,
  };
}

// ---------- Services ----------

export async function listServices(userId: string) {
  const business = await requireBusiness(userId);
  return owned.listServices(business.id);
}

export async function createService(userId: string, input: BusinessServiceInput) {
  const business = await requireBusiness(userId);
  const fields = toFields(input);

  if (!(await catalog.findActiveService(input.serviceId))) throw AppError.badRequest('That service does not exist');
  if ((await owned.countServices(business.id)) >= MAX_SERVICES) {
    throw AppError.badRequest(`You can list up to ${MAX_SERVICES} services`);
  }

  let id: string;
  try {
    id = await owned.insertService(business.id, fields);
  } catch (error) {
    if ((error as { code?: string }).code === '23505') throw AppError.conflict('You already offer this service. Edit it instead.');
    throw error;
  }
  const created = await owned.findService(business.id, id);
  if (!created) throw AppError.notFound('Service not found');
  return created;
}

export async function updateService(userId: string, id: string, input: BusinessServiceInput) {
  const business = await requireBusiness(userId);
  const existing = await owned.findService(business.id, id);
  if (!existing) throw AppError.notFound('Service not found');
  if (existing.serviceId !== input.serviceId) {
    throw AppError.badRequest('The service itself cannot be changed. Add a new service instead.');
  }

  await owned.updateService(business.id, id, toFields(input));
  const updated = await owned.findService(business.id, id);
  if (!updated) throw AppError.notFound('Service not found');
  return updated;
}

export async function deleteService(userId: string, id: string): Promise<void> {
  const business = await requireBusiness(userId);
  if (!(await owned.deleteService(business.id, id))) throw AppError.notFound('Service not found');
}

// ---------- Availability ----------

export async function getAvailability(userId: string) {
  const business = await requireBusiness(userId);
  const [hours, unavailableDates] = await Promise.all([
    owned.getHours(business.id),
    owned.listUnavailableDates(business.id),
  ]);
  return { acceptsEmergency: business.acceptsEmergency, hours, unavailableDates };
}

export async function updateAvailability(userId: string, input: AvailabilityInput) {
  const business = await requireBusiness(userId);
  await withTransaction(async (tx) => {
    await owned.replaceHours(business.id, input.hours, tx);
    await owned.setAcceptsEmergency(business.id, input.acceptsEmergency, tx);
  });
  return getAvailability(userId);
}

export async function addUnavailableDate(userId: string, input: UnavailableDateInput) {
  const business = await requireBusiness(userId);
  if (input.date < lagosToday()) throw AppError.badRequest('That date has already passed');
  if ((await owned.listUnavailableDates(business.id)).length >= MAX_UNAVAILABLE_DATES) {
    throw AppError.badRequest('You have reached the limit of blocked dates');
  }
  await owned.upsertUnavailableDate(business.id, input.date, input.reason ? input.reason : null);
  return getAvailability(userId);
}

export async function deleteUnavailableDate(userId: string, id: string) {
  const business = await requireBusiness(userId);
  if (!(await owned.deleteUnavailableDate(business.id, id))) throw AppError.notFound('Date not found');
  return getAvailability(userId);
}