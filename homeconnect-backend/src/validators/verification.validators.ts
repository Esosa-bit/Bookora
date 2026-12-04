import { z } from 'zod';

export const DOC_TYPES = [
  'government_id',
  'business_registration',
  'professional_certificate',
  'work_sample',
  'other',
] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const AWARDABLE_BADGES = ['identity_verified', 'business_verified', 'certified_professional'] as const;
export type AwardableBadge = (typeof AWARDABLE_BADGES)[number];

export const uploadDocumentSchema = z.object({ docType: z.enum(DOC_TYPES) });
export const submitVerificationSchema = z.object({ note: z.string().trim().max(1000).optional() });

export const reviewSchema = z
  .object({
    decision: z.enum(['approve', 'reject']),
    badges: z.array(z.enum(AWARDABLE_BADGES)).default([]),
    notes: z.string().trim().max(1000).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.decision === 'approve' && value.badges.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['badges'], message: 'Select at least one badge to award' });
    }
    if (value.decision === 'reject' && !value.notes) {
      ctx.addIssue({ code: 'custom', path: ['notes'], message: 'Explain why the request was rejected' });
    }
  });

export type ReviewInput = z.infer<typeof reviewSchema>;