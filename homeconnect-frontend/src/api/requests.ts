import { apiClient } from './client';
import type { CustomerRequestDetail, PreferredTime, RequestMedia, RequestSummary } from '@/types/jobs';

export interface CreateRequestInput {
  serviceId: number;
  addressId: string;
  title: string;
  description: string;
  preferredDate: string | null;
  preferredTime: PreferredTime;
  budgetMinKobo: number | null;
  budgetMaxKobo: number | null;
  budgetFlexible: boolean;
  isEmergency: boolean;
  targetBusinessId: string | null;
}

export async function fetchMyRequests(): Promise<RequestSummary[]> {
  return (await apiClient.get('/customer/requests')).data.data.requests as RequestSummary[];
}

export async function fetchMyRequest(id: string): Promise<CustomerRequestDetail> {
  return (await apiClient.get(`/customer/requests/${id}`)).data.data as CustomerRequestDetail;
}

export async function createRequest(input: CreateRequestInput): Promise<{ id: string; recipientCount: number }> {
  return (await apiClient.post('/customer/requests', input)).data.data as { id: string; recipientCount: number };
}

export async function uploadRequestMedia(requestId: string, file: File): Promise<RequestMedia[]> {
  const form = new FormData();
  form.append('file', file);
  return (await apiClient.post(`/customer/requests/${requestId}/media`, form)).data.data.media as RequestMedia[];
}

export async function cancelRequest(id: string): Promise<void> {
  await apiClient.post(`/customer/requests/${id}/cancel`);
}

export async function acceptQuotation(id: string): Promise<{ bookingId: string }> {
  return (await apiClient.post(`/customer/quotations/${id}/accept`)).data.data as { bookingId: string };
}

export async function rejectQuotation(id: string): Promise<void> {
  await apiClient.post(`/customer/quotations/${id}/reject`);
}
export async function deleteRequestMedia(requestId: string, mediaId: string): Promise<RequestMedia[]> {
  return (await apiClient.delete(`/customer/requests/${requestId}/media/${mediaId}`)).data.data.media as RequestMedia[];
}