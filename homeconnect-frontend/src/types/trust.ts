export interface ReviewSummary {
  average: number | null;
  count: number;
  /** distribution[0] is the number of 1-star reviews ... distribution[4] is 5-star */
  distribution: number[];
}

export interface PublicReview {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  reviewerName: string;
  serviceName: string;
  businessResponse: string | null;
  businessRespondedAt: string | null;
}

export interface MyReview {
  id: string;
  bookingId: string;
  rating: number;
  comment: string;
  status: 'published' | 'hidden';
  businessName: string;
  bookingTitle: string;
  businessResponse: string | null;
  createdAt: string;
}

export interface AwaitingReview {
  bookingId: string;
  title: string;
  businessName: string;
  confirmedAt: string;
}

export interface BusinessReview {
  id: string;
  rating: number;
  comment: string;
  status: 'published' | 'hidden';
  reviewerName: string;
  bookingTitle: string;
  businessResponse: string | null;
  businessRespondedAt: string | null;
  createdAt: string;
  reportedByMe: boolean;
}

export type DisputeStatus = 'open' | 'under_review' | 'resolved';
export type Outcome = 'customer_favoured' | 'business_favoured' | 'shared' | 'no_action';

export interface DisputeSummary {
  id: string;
  bookingId: string;
  bookingTitle: string;
  category: string;
  status: DisputeStatus;
  openerRole: 'customer' | 'business';
  outcome: Outcome | null;
  businessName: string;
  customerName: string;
  createdAt: string;
}

export interface DisputeDetail extends DisputeSummary {
  description: string;
  resolution: string | null;
  resolvedAt: string | null;
  assignedToName: string | null;
  customerId: string;
  businessId: string;
  businessUserId: string;
}

export interface DisputeMessage {
  id: number;
  authorId: string;
  authorName: string;
  authorRole: 'customer' | 'business' | 'admin';
  body: string;
  createdAt: string;
}

export interface Evidence {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedByName: string;
  createdAt: string;
}

export interface DisputeFull {
  dispute: DisputeDetail;
  messages: DisputeMessage[];
  evidence: Evidence[];
}

export interface Refund {
  id: string;
  amountKobo: number;
  status: 'recorded' | 'pending' | 'processed' | 'failed';
  source: 'manual' | 'paystack';
  reason: string;
  createdAt: string;
}

export interface ReviewReport {
  id: string;
  reason: string;
  status: 'open' | 'upheld' | 'dismissed';
  reporterName: string;
  createdAt: string;
}

export interface AdminReview {
  id: string;
  rating: number;
  comment: string;
  status: 'published' | 'hidden';
  hiddenReason: string | null;
  businessName: string;
  customerName: string;
  customerEmail: string;
  bookingTitle: string;
  businessResponse: string | null;
  createdAt: string;
  openReports: number;
}

export interface ListMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}