import { z } from 'zod';
import { isRealDate, lagosToday } from '../utils/date';
import { quotationTotal } from '../utils/quotation';

const money = z.number().int().min(0).max(10_000_000_000);
const date = z.string().refine(isRealDate, 'Enter a valid date');

/** There is no "total" field on purpose. The server calculates it. */
export const quotationSchema = z
  .object({
    labourKobo: money,
    materialsKobo: money,
    transportKobo: money,
    otherKobo: money,
    otherDescription: z.string().trim().max(200),
    durationDays: z.number().int().min(1, 'At least 1 day').max(365),
    proposedStartDate: date,
    validUntil: date,
    notes: z.string().trim().max(1000),
    terms: z.string().trim().max(2000),
  })
  .superRefine((value, ctx) => {
    const today = lagosToday();
    if (quotationTotal(value) <= 0) {
      ctx.addIssue({ code: 'custom', path: ['labourKobo'], message: 'The total must be more than ₦0' });
    }
    if (value.otherKobo > 0 && !value.otherDescription) {
      ctx.addIssue({ code: 'custom', path: ['otherDescription'], message: 'Say what the other charges are for' });
    }
    if (value.proposedStartDate < today) {
      ctx.addIssue({ code: 'custom', path: ['proposedStartDate'], message: 'Start date cannot be in the past' });
    }
    if (value.validUntil < today) {
      ctx.addIssue({ code: 'custom', path: ['validUntil'], message: 'Validity date cannot be in the past' });
    }
  });

export type QuotationInput = z.infer<typeof quotationSchema>;