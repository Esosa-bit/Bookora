import { z } from 'zod';

const amount = (text: string): number | null => (text === '' ? null : Number(text));
const invalid = (value: number | null) => value !== null && (!Number.isFinite(value) || value < 0 || value > 100_000_000);

export const serviceFormSchema = z
  .object({
    categoryId: z.number().int().min(1, 'Choose a category'),
    serviceId: z.number().int().min(1, 'Choose a service'),
    pricingType: z.enum(['fixed', 'range', 'starting', 'quote']),
    priceMin: z.string().trim(),
    priceMax: z.string().trim(),
    inspectionFee: z.string().trim(),
    emergencyFee: z.string().trim(),
    materialsIncluded: z.boolean(),
    notes: z.string().trim().max(500, 'Keep notes under 500 characters'),
    isActive: z.boolean(),
  })
  .superRefine((data, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    const min = amount(data.priceMin);
    const max = amount(data.priceMax);

    if (data.pricingType !== 'quote' && (min === null || invalid(min) || min <= 0)) {
      issue('priceMin', 'Enter a price greater than 0');
    }
    if (data.pricingType === 'range') {
      if (max === null || invalid(max) || max <= 0) issue('priceMax', 'Enter the highest price');
      else if (min !== null && max < min) issue('priceMax', 'Highest price cannot be below the lowest');
    }
    if (invalid(amount(data.inspectionFee))) issue('inspectionFee', 'Enter a valid amount');
    if (invalid(amount(data.emergencyFee))) issue('emergencyFee', 'Enter a valid amount');
  });

export type ServiceFormValues = z.infer<typeof serviceFormSchema>;