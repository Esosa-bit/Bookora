import { z } from 'zod';

export const payoutFormSchema = z.object({
  bankCode: z.string().min(1, 'Choose your bank'),
  accountNumber: z.string().trim().regex(/^\d{10}$/, 'Enter the 10-digit account number'),
  password: z.string().min(1, 'Enter your password to confirm'),
});
export type PayoutFormValues = z.infer<typeof payoutFormSchema>;