import { describe, expect, it } from 'vitest';
import { commissionForPayment, commissionOn } from '../src/utils/commission';
import { MIN_PAYMENT_KOBO, paymentOptions, resolvePaymentAmount } from '../src/utils/paymentOptions';
import { AppError } from '../src/utils/AppError';

const NAIRA = 100; // kobo

describe('commission', () => {
  it('calculates the example from the brief: ₦80,000 at 10% is ₦8,000', () => {
    expect(commissionOn(80_000 * NAIRA, 1000)).toBe(8_000 * NAIRA);
    expect(80_000 * NAIRA - commissionOn(80_000 * NAIRA, 1000)).toBe(72_000 * NAIRA);
  });

  it('splits a deposit and a balance so they add up to exactly the commission on the total', () => {
    const total = 80_000 * NAIRA;
    const deposit = commissionForPayment(1000, 0, 20_000 * NAIRA);
    const balance = commissionForPayment(1000, 20_000 * NAIRA, 60_000 * NAIRA);
    expect(deposit).toBe(2_000 * NAIRA);
    expect(balance).toBe(6_000 * NAIRA);
    expect(deposit + balance).toBe(commissionOn(total, 1000));
  });

  it('never drifts by a kobo, even with awkward amounts', () => {
    const total = 1_234_567; // kobo
    for (const first of [100_001, 333_333, 999_999]) {
      const rest = total - first;
      expect(commissionForPayment(750, 0, first) + commissionForPayment(750, first, rest)).toBe(commissionOn(total, 750));
    }
  });

  it('is zero at a 0% rate and works with whole kobo only', () => {
    expect(commissionOn(5_000_000, 0)).toBe(0);
    expect(Number.isInteger(commissionOn(333_333, 1234))).toBe(true);
  });
});

describe('payment options', () => {
  const total = 80_000 * NAIRA;

  it('offers full or a deposit between 10% and 90% when nothing is paid', () => {
    const options = paymentOptions(total, 0);
    expect(options.kinds).toEqual(['full', 'deposit']);
    expect(options.deposit).toEqual({ minKobo: 8_000 * NAIRA, maxKobo: 72_000 * NAIRA });
  });

  it('offers only the balance after a deposit, and nothing once paid', () => {
    expect(paymentOptions(total, 20_000 * NAIRA)).toMatchObject({ kinds: ['balance'], remainingKobo: 60_000 * NAIRA });
    expect(paymentOptions(total, total).kinds).toEqual([]);
  });

  it('decides the amount of a full or balance payment itself', () => {
    expect(resolvePaymentAmount('full', 1, total, 0)).toBe(total); // the browser's "1" is ignored
    expect(resolvePaymentAmount('balance', 999, total, 20_000 * NAIRA)).toBe(60_000 * NAIRA);
  });

  it('keeps a deposit inside the allowed range', () => {
    expect(resolvePaymentAmount('deposit', 20_000 * NAIRA, total, 0)).toBe(20_000 * NAIRA);
    expect(() => resolvePaymentAmount('deposit', 1_000 * NAIRA, total, 0)).toThrow(AppError);
    expect(() => resolvePaymentAmount('deposit', 79_000 * NAIRA, total, 0)).toThrow(AppError);
    expect(() => resolvePaymentAmount('deposit', null, total, 0)).toThrow(AppError);
  });

  it('refuses a second deposit, a full payment after a deposit, and paying a settled booking', () => {
    expect(() => resolvePaymentAmount('deposit', 10_000 * NAIRA, total, 20_000 * NAIRA)).toThrow(AppError);
    expect(() => resolvePaymentAmount('full', null, total, 20_000 * NAIRA)).toThrow(AppError);
    expect(() => resolvePaymentAmount('balance', null, total, total)).toThrow(AppError);
  });

  it('only offers a full payment when the total is too small for a deposit', () => {
    expect(paymentOptions(MIN_PAYMENT_KOBO, 0).kinds).toEqual(['full']);
  });
});