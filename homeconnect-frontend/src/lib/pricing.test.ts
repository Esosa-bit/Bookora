import { describe, expect, it } from 'vitest';
import { formatPrice } from './pricing';

const normalise = (text: string) => text.replace(/\u00a0/g, ' '); // Intl uses a non-breaking space

describe('formatPrice', () => {
  it('shows a range with both ends', () => {
    expect(normalise(formatPrice({ pricingType: 'range', priceMinKobo: 1_000_000, priceMaxKobo: 2_500_000 }))).toMatch(
      /10,000.*25,000/,
    );
  });
  it('shows "From" for a starting price', () => {
    expect(formatPrice({ pricingType: 'starting', priceMinKobo: 1_500_000, priceMaxKobo: null })).toMatch(/^From /);
  });
  it('shows a single amount for a fixed price', () => {
    expect(formatPrice({ pricingType: 'fixed', priceMinKobo: 5_000_000, priceMaxKobo: 5_000_000 })).toMatch(/50,000/);
  });
  it('never invents a price for quotation-only', () => {
    expect(formatPrice({ pricingType: 'quote', priceMinKobo: null, priceMaxKobo: null })).toBe('Price on request');
  });
});