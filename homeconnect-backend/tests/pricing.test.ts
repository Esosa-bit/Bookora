import { describe, expect, it } from 'vitest';
import { AppError } from '../src/utils/AppError';
import { FLEXIBLE_BUDGET_MARGIN, flexibleCeiling } from '../src/utils/budget';
import { isRealDate, lagosToday } from '../src/utils/date';
import { normalizePricing } from '../src/utils/pricing';

describe('normalizePricing', () => {
  it('fixed uses one price for both ends', () => {
    expect(normalizePricing('fixed', 2_500_000, null)).toEqual({ priceMinKobo: 2_500_000, priceMaxKobo: 2_500_000 });
  });
  it('starting has no upper price', () => {
    expect(normalizePricing('starting', 1_000_000, 9_999)).toEqual({ priceMinKobo: 1_000_000, priceMaxKobo: null });
  });
  it('range keeps both prices', () => {
    expect(normalizePricing('range', 1_000_000, 3_000_000)).toEqual({ priceMinKobo: 1_000_000, priceMaxKobo: 3_000_000 });
  });
  it('quote ignores any prices sent', () => {
    expect(normalizePricing('quote', 500, 900)).toEqual({ priceMinKobo: null, priceMaxKobo: null });
  });
  it('rejects a missing price or an upside-down range', () => {
    expect(() => normalizePricing('fixed', null, null)).toThrow(AppError);
    expect(() => normalizePricing('range', 3_000_000, 1_000_000)).toThrow(AppError);
    expect(() => normalizePricing('range', 1_000_000, null)).toThrow(AppError);
  });
});

describe('flexibleCeiling', () => {
  it('adds the margin only for a flexible search with a maximum', () => {
    expect(FLEXIBLE_BUDGET_MARGIN).toBe(0.2);
    expect(flexibleCeiling(3_000_000, true)).toBe(3_600_000);
    expect(flexibleCeiling(3_000_000, false)).toBeNull();
    expect(flexibleCeiling(null, true)).toBeNull();
  });
});

describe('dates', () => {
  it('recognises real and impossible dates', () => {
    expect(isRealDate('2026-12-25')).toBe(true);
    expect(isRealDate('2026-02-30')).toBe(false);
    expect(isRealDate('25/12/2026')).toBe(false);
  });
  it('gives today in YYYY-MM-DD form', () => {
    expect(lagosToday()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});