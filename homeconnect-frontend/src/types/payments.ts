export type PaymentKind = 'deposit' | 'balance' | 'full';
export type PaymentStatus = 'pending' | 'success' | 'failed' | 'abandoned';

export interface CustomerPayment {
  id: string;
  reference: string;
  bookingId: string;
  bookingTitle: string;
  kind: PaymentKind;
  status: PaymentStatus;
  amountKobo: number;
  channel: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface BookingPayments {
  totalKobo: number;
  paidKobo: number;
  remainingKobo: number;
  options: { kinds: PaymentKind[]; deposit: { minKobo: number; maxKobo: number } | null };
  blockedReason: string | null;
  payments: CustomerPayment[];
}

export interface Receipt {
  id: string;
  reference: string;
  kind: PaymentKind;
  amountKobo: number;
  channel: string | null;
  paidAt: string;
  bookingTitle: string;
  serviceName: string;
  businessName: string;
  customerName: string;
  customerEmail: string;
  agreedTotalKobo: number;
  paidToDateKobo: number;
}

export interface EarningsSummary {
  totalPaidKobo: number;
  commissionKobo: number;
  businessShareKobo: number;
  refundedKobo: number;
  netKobo: number;
  awaitingKobo: number;
  successfulPayments: number;
}

export interface BusinessPayment {
  id: string;
  bookingId: string;
  bookingTitle: string;
  customerName: string;
  kind: PaymentKind;
  status: PaymentStatus;
  amountKobo: number;
  commissionBps: number;
  commissionKobo: number;
  businessAmountKobo: number;
  refundedKobo: number;
  paidAt: string | null;
  createdAt: string;
}

export interface Earnings {
  summary: EarningsSummary;
  payments: BusinessPayment[];
  currentRateBps: number;
  payoutReady: boolean;
}

export interface PayoutStatus {
  ready: boolean;
  bankName: string | null;
  accountName: string | null;
  accountLast4: string | null;
  updatedAt: string | null;
}

export interface Bank {
  name: string;
  code: string;
}

export interface AdminPayment extends BusinessPayment {
  reference: string;
  businessName: string;
  customerEmail: string;
  needsReview: boolean;
  reviewNote: string | null;
  isDemo: boolean;
}

export interface CommissionState {
  currentRateBps: number;
  history: { id: number; rateBps: number; effectiveFrom: string; note: string | null; changedByName: string | null }[];
}