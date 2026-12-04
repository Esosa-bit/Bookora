import type { DocType } from '@/lib/labels';
import type { BusinessServiceItem, HoursRow } from '@/types/catalog';

export interface State {
  id: number;
  code: string;
  name: string;
}
export interface Lga {
  id: number;
  stateId: number;
  name: string;
}
export interface Neighbourhood {
  id: number;
  name: string;
}

export interface Address {
  id: string;
  label: string;
  stateId: number;
  stateName: string;
  lgaId: number;
  lgaName: string;
  neighbourhood: string;
  streetAddress: string;
  landmark: string | null;
  isDefault: boolean;
  createdAt: string;
}

export interface CustomerProfile {
  fullName: string;
  email: string;
  phone: string;
  stateId: number;
  stateName: string;
  lgaId: number;
  lgaName: string;
  neighbourhood: string;
}

export type VerificationStatus = 'not_submitted' | 'pending' | 'verified' | 'rejected' | 'suspended';
export type CoverageScope = 'local' | 'multiple_lgas' | 'entire_state' | 'multiple_states';
export type BusinessType = 'individual' | 'registered_company';

export interface CoverageArea {
  stateId: number;
  stateName: string;
  lgaId: number | null;
  lgaName: string | null;
}

export interface BusinessBadge {
  badge: string;
  awardedAt: string;
}

export interface BusinessProfile {
  id: string;
  businessName: string;
  businessType: BusinessType;
  description: string | null;
  yearsExperience: number;
  contactPhone: string;
  contactEmail: string | null;
  logoUrl: string | null;
  galleryUrls?: string[];
  stateId: number;
  stateName: string;
  lgaId: number;
  lgaName: string;
  neighbourhood: string;
  address: string;
  coverageScope: CoverageScope;
  callOutFeeKobo: number | null;
  transportFeeKobo: number | null;
  verificationStatus: VerificationStatus;
  coverage: CoverageArea[];
  badges: BusinessBadge[];
    acceptsEmergency: boolean;
  ratingAvg: number | null;
  ratingCount: number;
  completedJobs: number;
  /** Only present on public profiles */
  services?: BusinessServiceItem[];
  hours?: HoursRow[];
}

export interface VerificationDocument {
  id: string;
  docType: DocType;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface VerificationRequest {
  id: string;
  status: 'draft' | 'pending' | 'approved' | 'rejected';
  reviewNotes: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
}

export interface VerificationState {
  verificationStatus: VerificationStatus;
  businessType: BusinessType;
  request: VerificationRequest | null;
  documents: VerificationDocument[];
  badges: BusinessBadge[];
}

export interface VerificationSummary {
  id: string;
  status: string;
  submittedAt: string | null;
  businessId: string;
  businessName: string;
  businessType: string;
  stateName: string;
  ownerName: string;
  ownerEmail: string;
  documentCount: number;
}

export interface VerificationDetail {
  request: VerificationRequest;
  business: Omit<BusinessProfile, 'coverage' | 'badges'>;
  documents: VerificationDocument[];
  badges: BusinessBadge[];
}