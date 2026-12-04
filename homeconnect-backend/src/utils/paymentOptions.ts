import { AppError } from './AppError';

export const MIN_PAYMENT_KOBO = 10_000; // ₦100
export const DEPOSIT_MIN_PERCENT = 10;
export const DEPOSIT_MAX_PERCENT = 90;

export type PaymentKind = 'deposit' | 'balance' | 'full';

export interface PaymentOptions {
  remainingKobo: number;
  kinds: PaymentKind[];
  /** Allowed deposit range, or null when a deposit is not possible. */
  deposit: { minKobo: number; maxKobo: number } | null;
}

export function paymentOptions(totalKobo: number, paidKobo: number): PaymentOptions {
  const remainingKobo = totalKobo - paidKobo;
  if (remainingKobo <= 0) return { remainingKobo: 0, kinds: [], deposit: null };
  if (paidKobo > 0) return { remainingKobo, kinds: ['balance'], deposit: null };

  const minKobo = Math.max(MIN_PAYMENT_KOBO, Math.ceil((totalKobo * DEPOSIT_MIN_PERCENT) / 100));
  const maxKobo = Math.floor((totalKobo * DEPOSIT_MAX_PERCENT) / 100);
  if (minKobo > maxKobo) return { remainingKobo, kinds: ['full'], deposit: null };
  return { remainingKobo, kinds: ['full', 'deposit'], deposit: { minKobo, maxKobo } };
}

/** The exact amount to charge, or a clear error. The browser never decides the amount of a full or balance payment. */
export function resolvePaymentAmount(
  kind: PaymentKind,
  requestedKobo: number | null,
  totalKobo: number,
  paidKobo: number,
): number {
  const options = paymentOptions(totalKobo, paidKobo);
  if (options.kinds.length === 0) throw AppError.conflict('This booking is already fully paid');
  if (!options.kinds.includes(kind)) {
    throw AppError.badRequest(
      paidKobo > 0 ? 'A deposit was already paid. Pay the remaining balance.' : 'That payment option is not available for this booking',
    );
  }
  if (kind === 'full' || kind === 'balance') return options.remainingKobo;

  const range = options.deposit;
  if (!range || requestedKobo === null) throw AppError.badRequest('Enter a deposit amount');
  if (requestedKobo < range.minKobo || requestedKobo > range.maxKobo) {
    throw AppError.badRequest('The deposit must be between 10% and 90% of the total');
  }
  return requestedKobo;
}