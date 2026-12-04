import { apiClient } from './client';
import type { DisputeFull, DisputeSummary, ListMeta, Outcome } from '@/types/trust';

type Role = 'customer' | 'business' | 'admin';
const base = (role: Role) => (role === 'admin' ? '/admin/disputes' : '/disputes');

export async function fetchMyDisputes(): Promise<DisputeSummary[]> {
  return (await apiClient.get('/disputes')).data.data.disputes as DisputeSummary[];
}

export async function openDispute(input: { bookingId: string; category: string; description: string }): Promise<{ id: string }> {
  return (await apiClient.post('/disputes', input)).data.data as { id: string };
}

export async function fetchDispute(role: Role, id: string): Promise<DisputeFull> {
  return (await apiClient.get(`${base(role)}/${id}`)).data.data as DisputeFull;
}

export async function postDisputeMessage(role: Role, id: string, body: string): Promise<DisputeFull> {
  return (await apiClient.post(`${base(role)}/${id}/messages`, { body })).data.data as DisputeFull;
}

export async function uploadDisputeEvidence(id: string, file: File): Promise<DisputeFull> {
  const form = new FormData();
  form.append('file', file);
  return (await apiClient.post(`/disputes/${id}/evidence`, form)).data.data as DisputeFull;
}

export async function fetchEvidenceUrl(role: Role, id: string, evidenceId: string): Promise<string> {
  return (await apiClient.get(`${base(role)}/${id}/evidence/${evidenceId}/url`)).data.data.url as string;
}

// ----- admin only -----
export async function fetchAdminDisputes(status: string, page: number): Promise<{ disputes: DisputeSummary[]; meta: ListMeta }> {
  const response = await apiClient.get('/admin/disputes', { params: { status: status || undefined, page } });
  return { disputes: response.data.data.disputes, meta: response.data.meta };
}

export async function assignDispute(id: string): Promise<void> {
  await apiClient.post(`/admin/disputes/${id}/assign`);
}

export async function resolveDispute(id: string, input: { outcome: Outcome; resolution: string }): Promise<void> {
  await apiClient.post(`/admin/disputes/${id}/resolve`, input);
}