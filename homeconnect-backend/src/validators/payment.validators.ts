import { z } from 'zod';

export const initializePaymentSchema = z.object({
  kind: z.enum(['deposit', 'balance', 'full']),
  /** Only used for deposits. For full and balance payments the server decides the amount. */
  amountKobo: z.number().int().positive().max(10_000_000_000).nullable().optional(),
});

export const verifyPaymentSchema = z.object({
  reference: z
    .string()
    .trim()
    .min(5)
    .max(100)
    .regex(/^[A-Za-z0-9_.=-]+$/, 'Invalid payment reference'),
});

export const resolveAccountSchema = z.object({
  bankCode: z.string().trim().regex(/^\d{2,6}$/, 'Choose a bank'),
  accountNumber: z.string().trim().regex(/^\d{10}$/, 'Enter the 10-digit account number'),
});

export type InitializePaymentInput = z.infer<typeof initializePaymentSchema>;
export type ResolveAccountInput = z.infer<typeof resolveAccountSchema>;