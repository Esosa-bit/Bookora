import { z } from 'zod';

export const submitReviewSchema = z.object({
  rating: z.number().int().min(1, 'Choose a rating from 1 to 5').max(5),
  comment: z.string().trim().max(2000, 'Keep your review under 2,000 characters'),
});

export const respondSchema = z.object({ body: z.string().trim().min(1, 'Write a reply').max(1000) });
export const reportReviewSchema = z.object({ reason: z.string().trim().min(5, 'Say why').max(500) });
export const moderateReviewSchema = z.object({ reason: z.string().trim().min(5, 'Give a reason').max(500) });
export const resolveReportSchema = z.object({ decision: z.enum(['uphold', 'dismiss']) });

export type SubmitReviewInput = z.infer<typeof submitReviewSchema>;