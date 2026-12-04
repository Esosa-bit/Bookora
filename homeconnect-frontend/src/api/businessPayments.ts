import { apiClient } from './client';
import type { Bank, Earnings, PayoutStatus } from '@/types/payments';

export async function fetchEarnings(): Promise<Earnings> {
  return (await apiClient.get('/business/earnings')).data.data as Earnings;
}

export async function fetchPayout(): Promise<PayoutStatus> {
  return (await apiClient.get('/business/payout')).data.data as PayoutStatus;
}

export async function fetchBanks(): Promise<Bank[]> {
  return (await apiClient.get('/business/payout/banks')).data.data.banks as Bank[];
}

export async function resolveAccount(input: { bankCode: string; accountNumber: string }): Promise<string> {
  return (await apiClient.post('/business/payout/resolve', input)).data.data.accountName as string;
}

export async function savePayout(input: { bankCode: string; accountNumber: string; password: string }): Promise<PayoutStatus> {
  return (await apiClient.put('/business/payout', input)).data.data as PayoutStatus;
}