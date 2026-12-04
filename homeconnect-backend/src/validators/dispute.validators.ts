import { z } from 'zod';

export const DISPUTE_CATEGORIES = [
  'no_show',
  'poor_work',
  'incorrect_charges',
  'property_damage',
  'payment_issue',
  'misleading_info',
  'other',
] as const;

export const openDisputeSchema = z.object({
  bookingId: z.string().uuid(),
  category: z.enum(DISPUTE_CATEGORIES),
  description: z.string().trim().min(20, 'Please describe what happened (at least 20 characters)').max(3000),
});

export const disputeMessageSchema = z.object({ body: z.string().trim().min(1).max(2000) });

export const resolveDisputeSchema = z.object({
  outcome: z.enum(['customer_favoured', 'business_favoured', 'shared', 'no_action']),
  resolution: z.string().trim().min(10, 'Explain the decision').max(2000),
});

export const initiateRefundSchema = z.object({
  amountKobo: z.number().int().positive().max(10_000_000_000),
  reason: z.string().trim().min(5, 'Give a reason').max(500),
  disputeId: z.string().uuid().optional(),
});

export type OpenDisputeInput = z.infer<typeof openDisputeSchema>;
export type ResolveDisputeInput = z.infer<typeof resolveDisputeSchema>;
export type InitiateRefundInput = z.infer<typeof initiateRefundSchema>;