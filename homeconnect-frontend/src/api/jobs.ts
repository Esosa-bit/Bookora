import { apiClient } from './client';
import type { BusinessQuotationItem, BusinessRequest, BusinessRequestDetail, Quotation } from '@/types/jobs';

export interface QuotationInput {
  labourKobo: number;
  materialsKobo: number;
  transportKobo: number;
  otherKobo: number;
  otherDescription: string;
  durationDays: number;
  proposedStartDate: string;
  validUntil: string;
  notes: string;
  terms: string;
}

export async function fetchJobRequests(): Promise<BusinessRequest[]> {
  return (await apiClient.get('/business/requests')).data.data.requests as BusinessRequest[];
}

export async function fetchJobRequest(id: string): Promise<BusinessRequestDetail> {
  return (await apiClient.get(`/business/requests/${id}`)).data.data as BusinessRequestDetail;
}

export async function declineJobRequest(id: string, reason: string): Promise<void> {
  await apiClient.post(`/business/requests/${id}/decline`, { reason: reason || undefined });
}

export async function submitQuotation(requestId: string, input: QuotationInput): Promise<Quotation> {
  return (await apiClient.post(`/business/requests/${requestId}/quotation`, input)).data.data.quotation as Quotation;
}

export async function withdrawQuotation(id: string): Promise<void> {
  await apiClient.post(`/business/quotations/${id}/withdraw`);
}

export async function fetchMyQuotations(): Promise<BusinessQuotationItem[]> {
  return (await apiClient.get('/business/quotations')).data.data.quotations as BusinessQuotationItem[];
}