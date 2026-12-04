import { apiClient } from './client';
import type { AdminPayment, CommissionState } from '@/types/payments';

export async function fetchAdminPayments(status: string): Promise<AdminPayment[]> {
  const response = await apiClient.get('/admin/payments', { params: status ? { status } : {} });
  return response.data.data.payments as AdminPayment[];
}

export async function fetchCommission(): Promise<CommissionState> {
  return (await apiClient.get('/admin/commission')).data.data as CommissionState;
}

export async function setCommission(input: { rateBps: number; note: string }): Promise<CommissionState> {
  return (await apiClient.put('/admin/commission', { rateBps: input.rateBps, note: input.note || undefined })).data.data as CommissionState;
}

export async function recordRefund(
  paymentId: string,
  input: { amountKobo: number; reason: string; referenceNote: string },
): Promise<void> {
  await apiClient.post(`/admin/payments/${paymentId}/refunds`, {
    amountKobo: input.amountKobo,
    reason: input.reason,
    referenceNote: input.referenceNote || undefined,
  });
}