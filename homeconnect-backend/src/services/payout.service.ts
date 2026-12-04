import * as businesses from '../database/repositories/business.repository';
import * as payouts from '../database/repositories/payout.repository';
import * as users from '../database/repositories/user.repository';
import { AppError } from '../utils/AppError';
import { verifyPassword } from '../utils/password';
import type { ResolveAccountInput } from '../validators/payment.validators';
import * as paystack from './paystack.service';

const BANK_CACHE_MS = 24 * 60 * 60 * 1000;
let bankCache: { at: number; banks: { name: string; code: string }[] } | null = null;

export async function getBanks() {
  if (!bankCache || Date.now() - bankCache.at > BANK_CACHE_MS) {
    bankCache = { at: Date.now(), banks: await paystack.listBanks() };
  }
  return bankCache.banks;
}

async function requireBusiness(userId: string) {
  const business = await businesses.findByUserId(userId);
  if (!business) throw AppError.notFound('Business profile not found');
  return business;
}

export async function getStatus(userId: string) {
  const business = await requireBusiness(userId);
  const payout = await payouts.getPayout(business.id);
  return {
    ready: Boolean(payout?.subaccountCode),
    bankName: payout?.bankName ?? null,
    accountName: payout?.accountName ?? null,
    accountLast4: payout?.accountLast4 ?? null,
    updatedAt: payout?.updatedAt ?? null,
  };
}

/** Looks up the account holder's name so the business can check it before saving. */
export async function resolve(userId: string, input: ResolveAccountInput) {
  await requireBusiness(userId);
  return { accountName: await paystack.resolveAccount(input.bankCode, input.accountNumber) };
}

/** Changing where money goes is sensitive, so the password is required again. */
export async function save(userId: string, input: ResolveAccountInput & { password: string }) {
  const business = await requireBusiness(userId);

  const user = await users.findUserById(userId);
  if (!user || !(await verifyPassword(input.password, user.password_hash))) {
    throw new AppError(403, 'PASSWORD_INCORRECT', 'Your password is incorrect');
  }

  const bank = (await getBanks()).find((item) => item.code === input.bankCode);
  if (!bank) throw AppError.badRequest('Choose a valid bank');

  const accountName = await paystack.resolveAccount(input.bankCode, input.accountNumber);
  const details = { businessName: business.businessName, bankCode: input.bankCode, accountNumber: input.accountNumber };

  const existing = await payouts.getPayout(business.id);
  let subaccountCode = existing?.subaccountCode ?? null;
  if (subaccountCode) await paystack.updateSubaccount(subaccountCode, details);
  else subaccountCode = await paystack.createSubaccount(details);

  await payouts.savePayout(business.id, {
    subaccountCode,
    bankCode: bank.code,
    bankName: bank.name,
    accountName,
    accountLast4: input.accountNumber.slice(-4), // the full number is never stored by us
  });
  return getStatus(userId);
}