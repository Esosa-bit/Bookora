import { z } from 'zod';
import { todayInLagos } from '@/lib/schedule';

const amount = (text: string): number | null => (text.trim() === '' ? null : Number(text));
const invalid = (n: number | null) => n !== null && (!Number.isFinite(n) || n < 0 || n > 100_000_000);

export const requestFormSchema = z
  .object({
    categoryId: z.number().int().min(1, 'Choose a category'),
    serviceId: z.number().int().min(1, 'Choose the service you need'),
    addressId: z.string().min(1, 'Choose where the work is needed'),
    title: z.string().trim().min(5, 'Give your request a short title').max(120),
    description: z.string().trim().min(10, 'Describe the problem in a little more detail').max(2000),
    preferredDate: z.string(),
    preferredTime: z.enum(['morning', 'afternoon', 'evening', 'flexible']),
    budgetMin: z.string().trim(),
    budgetMax: z.string().trim(),
    budgetFlexible: z.boolean(),
    isEmergency: z.boolean(),
  })
  .superRefine((data, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (data.preferredDate && data.preferredDate < todayInLagos()) issue('preferredDate', 'Date cannot be in the past');

    const min = amount(data.budgetMin);
    const max = amount(data.budgetMax);
    if (invalid(min)) issue('budgetMin', 'Enter a valid amount');
    if (invalid(max)) issue('budgetMax', 'Enter a valid amount');
    if (min !== null && max !== null && !invalid(min) && !invalid(max) && min > max) {
      issue('budgetMax', 'Maximum must not be below the minimum');
    }
  });

export type RequestFormValues = z.infer<typeof requestFormSchema>;