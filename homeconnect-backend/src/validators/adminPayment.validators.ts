import { z } from 'zod';

export const commissionSchema = z.object({
  rateBps: z.number().int().min(0).max(5000, 'The commission cannot be above 50%'),
  note: z.string().trim().max(200).optional(),
});

export const refundSchema = z.object({
  amountKobo: z.number().int().positive().max(10_000_000_000),
  reason: z.string().trim().min(5, 'Give a reason').max(500),
  referenceNote: z.string().trim().max(200).optional(),
});

export type CommissionInput = z.infer<typeof commissionSchema>;
export type RefundInput = z.infer<typeof refundSchema>;