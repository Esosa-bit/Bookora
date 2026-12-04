import { z } from 'zod';
import { PRICING_TYPES } from '../utils/pricing';

const price = z.number().int().positive().max(10_000_000_000).nullable();
const fee = z.number().int().min(0).max(10_000_000_000).nullable();

/** Amounts are in kobo. `normalizePricing` then checks them against the pricing type. */
export const businessServiceSchema = z.object({
  serviceId: z.number().int().positive(),
  pricingType: z.enum(PRICING_TYPES),
  priceMinKobo: price,
  priceMaxKobo: price,
  inspectionFeeKobo: fee,
  emergencyFeeKobo: fee,
  materialsIncluded: z.boolean(),
  notes: z.string().trim().max(500),
  isActive: z.boolean(),
});

export type BusinessServiceInput = z.infer<typeof businessServiceSchema>;