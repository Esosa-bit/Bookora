import { z } from 'zod';
import { isRealDate, lagosToday } from '../utils/date';

const kobo = z.number().int().min(0).max(10_000_000_000).nullable();

export const createRequestSchema = z
  .object({
    serviceId: z.number().int().positive(),
    addressId: z.string().uuid('Choose one of your saved addresses'),
    title: z.string().trim().min(5, 'Give your request a short title').max(120),
    description: z.string().trim().min(10, 'Describe the problem in a little more detail').max(2000),
    preferredDate: z.string().refine(isRealDate, 'Enter a valid date').nullable(),
    preferredTime: z.enum(['morning', 'afternoon', 'evening', 'flexible']),
    budgetMinKobo: kobo,
    budgetMaxKobo: kobo,
    budgetFlexible: z.boolean(),
    isEmergency: z.boolean(),
    targetBusinessId: z.string().uuid().nullable(),
  })
  .superRefine((value, ctx) => {
    if (value.preferredDate && value.preferredDate < lagosToday()) {
      ctx.addIssue({ code: 'custom', path: ['preferredDate'], message: 'Preferred date cannot be in the past' });
    }
    if (value.budgetMinKobo !== null && value.budgetMaxKobo !== null && value.budgetMinKobo > value.budgetMaxKobo) {
      ctx.addIssue({ code: 'custom', path: ['budgetMaxKobo'], message: 'Maximum budget must not be below the minimum' });
    }
  });

export const cancelSchema = z.object({ reason: z.string().trim().min(5, 'Please give a short reason').max(500) });
export const declineSchema = z.object({ reason: z.string().trim().max(500).optional() });

export type CreateRequestInput = z.infer<typeof createRequestSchema>;