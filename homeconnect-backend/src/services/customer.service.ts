import { withTransaction } from '../database/pool';
import * as customers from '../database/repositories/customer.repository';
import { AppError } from '../utils/AppError';
import type { AddressInput, UpdateCustomerProfileInput } from '../validators/customer.validators';
import { assertLgaInState } from './location.service';

const MAX_ADDRESSES = 20;

export async function getProfile(userId: string) {
  const profile = await customers.findProfile(userId);
  if (!profile) throw AppError.notFound('Customer profile not found');
  return profile;
}

export async function updateProfile(userId: string, input: UpdateCustomerProfileInput) {
  await assertLgaInState(input.stateId, input.lgaId);
  await withTransaction(async (tx) => {
    await customers.updateUserBasics(userId, input.fullName, input.phone, tx);
    await customers.updateProfileLocation(userId, input, tx);
  });
  return getProfile(userId);
}

export const listAddresses = (userId: string) => customers.listAddresses(userId);

const toFields = (input: AddressInput, isDefault: boolean) => ({
  label: input.label,
  stateId: input.stateId,
  lgaId: input.lgaId,
  neighbourhood: input.neighbourhood,
  streetAddress: input.streetAddress,
  landmark: input.landmark ? input.landmark : null,
  isDefault,
});

export async function createAddress(userId: string, input: AddressInput) {
  await assertLgaInState(input.stateId, input.lgaId);

  const id = await withTransaction(async (tx) => {
    const count = await customers.countAddresses(userId, tx);
    if (count >= MAX_ADDRESSES) throw AppError.badRequest(`You can save up to ${MAX_ADDRESSES} addresses`);

    const makeDefault = input.isDefault || count === 0; // the first address is always the default
    if (makeDefault) await customers.clearDefaultAddress(userId, tx);
    return customers.insertAddress(userId, toFields(input, makeDefault), tx);
  });

  const created = await customers.findAddress(userId, id);
  if (!created) throw AppError.notFound('Address not found');
  return created;
}

export async function updateAddress(userId: string, id: string, input: AddressInput) {
  await assertLgaInState(input.stateId, input.lgaId);

  await withTransaction(async (tx) => {
    const existing = await customers.findAddress(userId, id, tx);
    if (!existing) throw AppError.notFound('Address not found');

    // The default address cannot be un-defaulted directly; choose another one as default instead.
    const makeDefault = input.isDefault || existing.isDefault;
    if (makeDefault && !existing.isDefault) await customers.clearDefaultAddress(userId, tx);
    await customers.updateAddress(userId, id, toFields(input, makeDefault), tx);
  });

  const updated = await customers.findAddress(userId, id);
  if (!updated) throw AppError.notFound('Address not found');
  return updated;
}

export async function deleteAddress(userId: string, id: string): Promise<void> {
  await withTransaction(async (tx) => {
    const existing = await customers.findAddress(userId, id, tx);
    if (!existing) throw AppError.notFound('Address not found');
    await customers.deleteAddress(userId, id, tx);
    if (existing.isDefault) await customers.promoteNewestAddress(userId, tx);
  });
}