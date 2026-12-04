import { apiClient } from './client';
import type {
  BusinessProfile,
  BusinessType,
  CoverageScope,
  VerificationDetail,
  VerificationState,
  VerificationSummary,
} from '@/types/domain';
import type { DocType } from '@/lib/labels';

export interface BusinessProfileInput {
  businessName: string;
  businessType: BusinessType;
  description: string;
  yearsExperience: number;
  contactPhone: string;
  contactEmail: string;
  stateId: number;
  lgaId: number;
  neighbourhood: string;
  address: string;
}

export interface CoverageInput {
  scope: CoverageScope;
  areas: { stateId: number; lgaId: number | null }[];
  callOutFeeKobo: number | null;
  transportFeeKobo: number | null;
}

export async function fetchOwnBusiness(): Promise<BusinessProfile> {
  return (await apiClient.get('/business/me')).data.data.business as BusinessProfile;
}

export async function updateOwnBusiness(
  input: BusinessProfileInput,
): Promise<{ business: BusinessProfile; coverageReset: boolean }> {
  return (await apiClient.put('/business/me', input)).data.data;
}

export async function updateCoverage(input: CoverageInput): Promise<BusinessProfile> {
  return (await apiClient.put('/business/me/coverage', input)).data.data.business as BusinessProfile;
}

export async function uploadLogo(file: File): Promise<BusinessProfile> {
  const form = new FormData();
  form.append('file', file);
  return (await apiClient.post('/business/me/logo', form)).data.data.business as BusinessProfile;
}

export async function fetchPublicBusiness(id: string): Promise<BusinessProfile> {
  return (await apiClient.get(`/businesses/${id}`)).data.data.business as BusinessProfile;
}

// ----- Verification (business side) -----

export async function fetchVerification(): Promise<VerificationState> {
  return (await apiClient.get('/business/me/verification')).data.data as VerificationState;
}

export async function uploadVerificationDocument(file: File, docType: DocType): Promise<VerificationState> {
  const form = new FormData();
  form.append('docType', docType); // text fields go BEFORE the file
  form.append('file', file);
  return (await apiClient.post('/business/me/verification/documents', form)).data.data as VerificationState;
}

export async function deleteVerificationDocument(id: string): Promise<VerificationState> {
  return (await apiClient.delete(`/business/me/verification/documents/${id}`)).data.data as VerificationState;
}

export async function submitVerification(note: string): Promise<VerificationState> {
  return (await apiClient.post('/business/me/verification/submit', { note: note || undefined })).data
    .data as VerificationState;
}

// ----- Verification (admin side) -----

export async function fetchVerificationRequests(status: string): Promise<VerificationSummary[]> {
  const response = await apiClient.get('/admin/verification-requests', { params: { status } });
  return response.data.data.requests as VerificationSummary[];
}

export async function fetchVerificationDetail(id: string): Promise<VerificationDetail> {
  return (await apiClient.get(`/admin/verification-requests/${id}`)).data.data as VerificationDetail;
}

export async function fetchDocumentUrl(documentId: string): Promise<string> {
  return (await apiClient.get(`/admin/verification-documents/${documentId}/url`)).data.data.url as string;
}

export async function reviewVerification(
  id: string,
  input: { decision: 'approve' | 'reject'; badges: string[]; notes: string },
): Promise<void> {
  await apiClient.post(`/admin/verification-requests/${id}/review`, {
    decision: input.decision,
    badges: input.badges,
    notes: input.notes || undefined,
  });
}