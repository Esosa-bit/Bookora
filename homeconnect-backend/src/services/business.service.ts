import { withTransaction } from '../database/pool';
import * as businesses from '../database/repositories/business.repository';
import * as locations from '../database/repositories/location.repository';
import { AppError } from '../utils/AppError';
import { deriveCoverageAreas, type Area } from '../utils/coverage';
import { detectFileType } from '../utils/fileValidation';
import type { CoverageInput, UpdateBusinessInput } from '../validators/business.validators';
import { assertLgaInState } from './location.service';
import { deleteAsset, uploadPublicImage } from './storage.service';
import * as owned from '../database/repositories/businessService.repository';

async function requireBusiness(userId: string) {
  const business = await businesses.findByUserId(userId);
  if (!business) throw AppError.notFound('Business profile not found');
  return business;
}

async function withExtras(business: businesses.BusinessDto) {
  const [coverage, badges] = await Promise.all([
    businesses.getCoverage(business.id),
    businesses.listBadges(business.id),
  ]);
  return { ...business, coverage, badges };
}

export async function getOwnBusiness(userId: string) {
  return withExtras(await requireBusiness(userId));
}

export async function updateOwnBusiness(userId: string, input: UpdateBusinessInput) {
  const existing = await requireBusiness(userId);
  await assertLgaInState(input.stateId, input.lgaId);

  const locationChanged = existing.stateId !== input.stateId || existing.lgaId !== input.lgaId;

  await withTransaction(async (tx) => {
    await businesses.updateBusiness(
      existing.id,
      {
        businessName: input.businessName,
        businessType: input.businessType,
        description: input.description || null,
        yearsExperience: input.yearsExperience,
        contactPhone: input.contactPhone,
        contactEmail: input.contactEmail || null,
        stateId: input.stateId,
        lgaId: input.lgaId,
        neighbourhood: input.neighbourhood,
        address: input.address,
      },
      tx,
    );
    if (locationChanged) {
      // Coverage was built around the old location, so it restarts from the new one.
      await businesses.replaceCoverage(existing.id, [{ stateId: input.stateId, lgaId: input.lgaId }], tx);
      await businesses.resetCoverageScope(existing.id, tx);
    }
  });

  return { business: await getOwnBusiness(userId), coverageReset: locationChanged };
}

async function assertAreasExist(areas: Area[]): Promise<void> {
  const lgaAreas = areas.flatMap((a) => (a.lgaId === null ? [] : [{ lgaId: a.lgaId, stateId: a.stateId }]));
  if (lgaAreas.length > 0) {
    const valid = await locations.countValidLgaPairs(
      lgaAreas.map((a) => a.lgaId),
      lgaAreas.map((a) => a.stateId),
    );
    if (valid !== lgaAreas.length) throw AppError.badRequest('One of the selected LGAs does not match its state');
  }
  const stateIds = [...new Set(areas.map((a) => a.stateId))];
  if ((await locations.countExistingStates(stateIds)) !== stateIds.length) {
    throw AppError.badRequest('One of the selected states does not exist');
  }
}

export async function updateCoverage(userId: string, input: CoverageInput) {
  const business = await requireBusiness(userId);
  const areas = deriveCoverageAreas(
    { stateId: business.stateId, lgaId: business.lgaId },
    input.scope,
    input.areas,
  );
  await assertAreasExist(areas);

  await withTransaction(async (tx) => {
    await businesses.replaceCoverage(business.id, areas, tx);
    await businesses.updateCoverageSettings(
      business.id,
      input.scope,
      input.callOutFeeKobo,
      input.transportFeeKobo,
      tx,
    );
  });
  return getOwnBusiness(userId);
}

export async function uploadLogo(userId: string, file: { buffer: Buffer }) {
  const business = await requireBusiness(userId);
  const detected = detectFileType(file.buffer);
  if (!detected || detected.mime === 'application/pdf') {
    throw AppError.badRequest('Logo must be a JPG, PNG or WebP image');
  }

  const oldPublicId = await businesses.getLogoPublicId(business.id);
  const stored = await uploadPublicImage(file.buffer, `logos/${business.id}`);
  await businesses.setLogo(business.id, stored.url, stored.publicId);
  if (oldPublicId) await deleteAsset(oldPublicId, 'upload');
  return getOwnBusiness(userId);
}

/** Public profile: never exposes the owner's user id. */
export async function getPublicBusiness(id: string) {
  const business = await businesses.findActiveById(id);
  if (!business) throw AppError.notFound('Business not found');
  const { userId: _ownerId, ...publicFields } = business;
    const [coverage, badges, services, hours] = await Promise.all([
    businesses.getCoverage(id),
    businesses.listBadges(id),
    owned.listActiveServices(id),
    owned.getHours(id),
  ]);
  return { ...publicFields, coverage, badges, services, hours };
}