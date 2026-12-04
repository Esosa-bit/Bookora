import type { Tone } from '@/lib/jobLabels';
import type { PaymentKind, PaymentStatus } from '@/types/payments';

export const PAYMENT_KIND_LABELS: Record<PaymentKind, string> = {
  deposit: 'Deposit',
  balance: 'Balance',
  full: 'Full payment',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: 'In progress',
  success: 'Paid',
  failed: 'Failed',
  abandoned: 'Not completed',
};

export const paymentTone = (status: PaymentStatus): Tone =>
  status === 'success' ? 'green' : status === 'pending' ? 'blue' : status === 'failed' ? 'red' : 'slate';

/** 1000 basis points is 10%. */
export const bpsToPercent = (bps: number): string => `${bps / 100}%`;