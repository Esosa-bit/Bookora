import { AppError } from './AppError';

export const PRICING_TYPES = ['fixed', 'range', 'starting', 'quote'] as const;
export type PricingType = (typeof PRICING_TYPES)[number];

export interface NormalizedPrice {
  priceMinKobo: number | null;
  priceMaxKobo: number | null;
}

/** Turns what the form sent into the exact shape the database accepts. */
export function normalizePricing(type: PricingType, min: number | null, max: number | null): NormalizedPrice {
  switch (type) {
    case 'quote':
      return { priceMinKobo: null, priceMaxKobo: null };
    case 'fixed':
      if (min === null) throw AppError.badRequest('Enter the price');
      return { priceMinKobo: min, priceMaxKobo: min };
    case 'starting':
      if (min === null) throw AppError.badRequest('Enter the starting price');
      return { priceMinKobo: min, priceMaxKobo: null };
    case 'range':
      if (min === null || max === null) throw AppError.badRequest('Enter both the lowest and the highest price');
      if (max < min) throw AppError.badRequest('The highest price cannot be lower than the lowest price');
      return { priceMinKobo: min, priceMaxKobo: max };
  }
}