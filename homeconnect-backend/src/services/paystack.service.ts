import { z } from 'zod';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { AppError } from '../utils/AppError';

const TIMEOUT_MS = 15_000;

export interface PaystackTransaction {
  id: number;
  status: string;
  reference: string;
  amount: number; // kobo
  currency: string;
  channel: string | null;
  paidAt: string | null;
  gatewayResponse: string | null;
}

export const paymentsConfigured = (): boolean => Boolean(env.PAYSTACK_SECRET_KEY);

function requireKey(): string {
  if (!env.PAYSTACK_SECRET_KEY) {
    throw new AppError(503, 'PAYMENTS_NOT_CONFIGURED', 'Online payments are not available right now.');
  }
  return env.PAYSTACK_SECRET_KEY;
}

async function call<T>(
  method: 'GET' | 'POST' | 'PUT',
  path: string,
  body: unknown,
  schema: z.ZodType<T>,
  failMessage?: string,
): Promise<T> {
  const key = requireKey();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const safePath = path.split('?')[0]; // the query string can hold an account number, so it is never logged

  try {
    const response = await fetch(`${env.PAYSTACK_BASE_URL}${path}`, {
      method,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
    const json: unknown = await response.json().catch(() => null);
    const accepted = response.ok && typeof json === 'object' && json !== null && (json as { status?: unknown }).status === true;

    if (!accepted) {
      const providerMessage = typeof json === 'object' && json !== null ? (json as { message?: unknown }).message : undefined;
      logger.warn({ path: safePath, status: response.status, providerMessage }, 'Paystack request was not accepted');
      if (failMessage && response.status >= 400 && response.status < 500) throw AppError.badRequest(failMessage);
      throw new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'The payment provider could not complete that request. Please try again.');
    }

    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      logger.error({ path: safePath }, 'Unexpected response shape from Paystack');
      throw new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'The payment provider sent an unexpected response.');
    }
    return parsed.data;
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new AppError(504, 'PAYMENT_PROVIDER_TIMEOUT', 'The payment provider took too long to respond. Please try again.');
    }
    logger.error({ path: safePath, message: error instanceof Error ? error.message : 'unknown' }, 'Paystack call failed');
    throw new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'We could not reach the payment provider. Please try again.');
  } finally {
    clearTimeout(timer);
  }
}

// ---------- Transactions ----------

const transactionData = z.object({
  id: z.number(),
  status: z.string(),
  reference: z.string(),
  amount: z.number(),
  currency: z.string(),
  channel: z.string().nullish(),
  paid_at: z.string().nullish(),
  gateway_response: z.string().nullish(),
});

const initializeSchema = z.object({
  data: z.object({ authorization_url: z.string().url(), access_code: z.string(), reference: z.string() }),
});

export async function initializeTransaction(input: {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  subaccountCode: string;
  commissionKobo: number;
  metadata: Record<string, string>;
}): Promise<{ authorizationUrl: string; accessCode: string; reference: string }> {
  const result = await call(
    'POST',
    '/transaction/initialize',
    {
      email: input.email,
      amount: input.amountKobo,
      currency: 'NGN',
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata,
      // Split payment: the business's subaccount receives the payment, minus the flat platform commission.
      subaccount: input.subaccountCode,
      bearer: env.PAYSTACK_FEE_BEARER,
      // Only sent when above zero, because Paystack treats 0 as "not set" and would apply a default percentage.
      ...(input.commissionKobo > 0 ? { transaction_charge: input.commissionKobo } : {}),
    },
    initializeSchema,
  );
  return {
    authorizationUrl: result.data.authorization_url,
    accessCode: result.data.access_code,
    reference: result.data.reference,
  };
}

/** Asks Paystack what really happened. This is the only source of truth for a payment's outcome. */
export async function verifyTransaction(reference: string): Promise<PaystackTransaction> {
  const result = await call('GET', `/transaction/verify/${encodeURIComponent(reference)}`, undefined, z.object({ data: transactionData }));
  const d = result.data;
  return {
    id: d.id,
    status: d.status,
    reference: d.reference,
    amount: d.amount,
    currency: d.currency,
    channel: d.channel ?? null,
    paidAt: d.paid_at ?? null,
    gatewayResponse: d.gateway_response ?? null,
  };
}

// ---------- Banks and subaccounts ----------

const bankList = z.object({
  data: z.array(z.object({ name: z.string(), code: z.string(), active: z.boolean().nullish(), is_deleted: z.boolean().nullish() })),
});

export async function listBanks(): Promise<{ name: string; code: string }[]> {
  const banks: { name: string; code: string }[] = [];
  const perPage = 100;
  for (let page = 1; page <= 10; page += 1) {
    const result = await call('GET', `/bank?country=nigeria&currency=NGN&perPage=${perPage}&page=${page}`, undefined, bankList);
    for (const bank of result.data) {
      if (bank.active !== false && !bank.is_deleted) banks.push({ name: bank.name, code: bank.code });
    }
    if (result.data.length < perPage) break;
  }
  return banks.sort((a, b) => a.name.localeCompare(b.name));
}

export async function resolveAccount(bankCode: string, accountNumber: string): Promise<string> {
  const result = await call(
    'GET',
    `/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`,
    undefined,
    z.object({ data: z.object({ account_name: z.string() }) }),
    'We could not verify that account. Check the bank and the account number.',
  );
  return result.data.account_name;
}

export async function createSubaccount(input: { businessName: string; bankCode: string; accountNumber: string }): Promise<string> {
  const result = await call(
    'POST',
    '/subaccount',
    {
      business_name: input.businessName,
      settlement_bank: input.bankCode,
      account_number: input.accountNumber,
      // The platform commission is sent as a flat amount on every payment, so no default percentage applies.
      percentage_charge: 0,
    },
    z.object({ data: z.object({ subaccount_code: z.string() }) }),
    'We could not set up that payout account. Check the details and try again.',
  );
  return result.data.subaccount_code;
}

export async function updateSubaccount(
  code: string,
  input: { businessName: string; bankCode: string; accountNumber: string },
): Promise<void> {
  await call(
    'PUT',
    `/subaccount/${encodeURIComponent(code)}`,
    { business_name: input.businessName, settlement_bank: input.bankCode, account_number: input.accountNumber },
    z.unknown(),
    'We could not update that payout account. Check the details and try again.',
  );
}
const refundResponse = z.object({
  data: z.object({ id: z.union([z.number(), z.string()]).nullish(), status: z.string().nullish() }).passthrough(),
});

/** Asks Paystack to refund (part of) a payment. Paystack decides whether it goes through. */
export async function createRefund(input: {
  reference: string;
  amountKobo: number;
  customerNote: string;
  merchantNote: string;
}): Promise<{ providerId: string | null; status: 'pending' | 'processed' | 'failed' }> {
  const result = await call(
    'POST',
    '/refund',
    {
      transaction: input.reference,
      amount: input.amountKobo,
      currency: 'NGN',
      customer_note: input.customerNote,
      merchant_note: input.merchantNote,
    },
    refundResponse,
    'Paystack could not start that refund. Check the payment and the amount.',
  );
  const status = result.data.status === 'processed' ? 'processed' : result.data.status === 'failed' ? 'failed' : 'pending';
  const id = result.data.id;
  return { providerId: id === null || id === undefined ? null : String(id), status };
}