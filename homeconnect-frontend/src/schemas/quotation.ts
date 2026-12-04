import { z } from 'zod';
import { todayInLagos } from '@/lib/schedule';

const naira = (text: string): number => (text.trim() === '' ? 0 : Number(text));
const badMoney = (text: string) => {
  const n = naira(text);
  return !Number.isFinite(n) || n < 0 || n > 100_000_000;
};

export const quotationFormSchema = z
  .object({
    labour: z.string().trim(),
    materials: z.string().trim(),
    transport: z.string().trim(),
    other: z.string().trim(),
    otherDescription: z.string().trim().max(200),
    durationDays: z.string().trim(),
    proposedStartDate: z.string().min(1, 'Choose a start date'),
    validUntil: z.string().min(1, 'Choose how long this quotation is valid'),
    notes: z.string().trim().max(1000),
    terms: z.string().trim().max(2000),
  })
  .superRefine((data, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    const today = todayInLagos();

    for (const key of ['labour', 'materials', 'transport', 'other'] as const) {
      if (badMoney(data[key])) issue(key, 'Enter a valid amount');
    }
    const total = naira(data.labour) + naira(data.materials) + naira(data.transport) + naira(data.other);
    if (total <= 0) issue('labour', 'The total must be more than ₦0');
    if (naira(data.other) > 0 && !data.otherDescription) issue('otherDescription', 'Say what the other charges are for');

    const days = Number(data.durationDays);
    if (!Number.isInteger(days) || days < 1 || days > 365) issue('durationDays', 'Enter 1 to 365 days');
    if (data.proposedStartDate && data.proposedStartDate < today) issue('proposedStartDate', 'Start date cannot be in the past');
    if (data.validUntil && data.validUntil < today) issue('validUntil', 'Validity date cannot be in the past');
  });

export type QuotationFormValues = z.infer<typeof quotationFormSchema>;

/** Naira form text to whole kobo. */
export const toKoboAmount = (text: string): number => Math.round(naira(text) * 100);