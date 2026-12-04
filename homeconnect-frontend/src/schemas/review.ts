import { z } from 'zod';

export const reviewFormSchema = z.object({
  rating: z.number().int().min(1, 'Choose a rating from 1 to 5 stars').max(5),
  comment: z.string().trim().max(2000, 'Keep your review under 2,000 characters'),
});
export type ReviewFormValues = z.infer<typeof reviewFormSchema>;

export const disputeFormSchema = z.object({
  category: z.string().min(1, 'Choose what went wrong'),
  description: z.string().trim().min(20, 'Please describe what happened (at least 20 characters)').max(3000),
});
export type DisputeFormValues = z.infer<typeof disputeFormSchema>;