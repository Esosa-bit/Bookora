export type RequestStatus = 'open' | 'booked' | 'cancelled';
export type QuotationStatus = 'submitted' | 'accepted' | 'rejected' | 'withdrawn';
export type PreferredTime = 'morning' | 'afternoon' | 'evening' | 'flexible';
export type BookingStatus =
  | 'quotation_accepted'
  | 'confirmed'
  | 'professional_assigned'
  | 'on_the_way'
  | 'work_started'
  | 'in_progress'
  | 'work_completed'
  | 'customer_confirmed'
  | 'cancelled';

export interface RequestSummary {
  id: string;
  title: string;
  status: RequestStatus;
  isEmergency: boolean;
  createdAt: string;
  serviceName: string;
  categoryName: string;
  stateName: string;
  lgaName: string;
  neighbourhood: string;
  quotationCount: number;
  recipientCount: number;
  bookingId: string | null;
}

export interface RequestDetail extends RequestSummary {
  description: string;
  serviceId: number;
  preferredDate: string | null;
  preferredTime: PreferredTime;
  budgetMinKobo: number | null;
  budgetMaxKobo: number | null;
  budgetFlexible: boolean;
  streetAddress: string;
  landmark: string | null;
  targetBusinessId: string | null;
}

export interface RequestMedia {
  id: string;
  kind: 'image' | 'video';
  mimeType: string;
  sizeBytes: number;
  url: string | null;
}

export interface QuotationParts {
  labourKobo: number;
  materialsKobo: number;
  transportKobo: number;
  otherKobo: number;
  otherDescription: string | null;
  totalKobo: number;
}

export interface Quotation extends QuotationParts {
  id: string;
  requestId: string;
  businessId: string;
  status: QuotationStatus;
  durationDays: number;
  proposedStartDate: string;
  validUntil: string;
  notes: string | null;
  terms: string | null;
  expired: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface QuotationWithBusiness extends Quotation {
  businessName: string;
  logoUrl: string | null;
  verificationStatus: string;
  yearsExperience: number;
  ratingAvg: number | null;
  ratingCount: number;
  completedJobs: number;
  badges: string[];
}

export interface CustomerRequestDetail {
  request: RequestDetail;
  media: RequestMedia[];
  quotations: QuotationWithBusiness[];
}

export interface BusinessRequest {
  id: string;
  title: string;
  description: string;
  requestStatus: RequestStatus;
  isEmergency: boolean;
  createdAt: string;
  serviceName: string;
  categoryName: string;
  stateName: string;
  lgaName: string;
  neighbourhood: string;
  preferredDate: string | null;
  preferredTime: PreferredTime;
  budgetMinKobo: number | null;
  budgetMaxKobo: number | null;
  budgetFlexible: boolean;
  customerFirstName: string;
  myStatus: 'new' | 'declined' | 'quoted';
  quotationId: string | null;
  quotationStatus: string | null;
  quotationTotalKobo: number | null;
  bookingId: string | null;
  streetAddress: string | null;
  landmark: string | null;
}

export interface BusinessRequestDetail {
  request: BusinessRequest;
  media: RequestMedia[];
  quotation: Quotation | null;
}

export interface BusinessQuotationItem extends Quotation {
  requestTitle: string;
  serviceName: string;
  requestStatus: string;
}

export interface Booking {
  id: string;
  requestId: string;
  quotationId: string;
  status: BookingStatus;
  agreedTotalKobo: number;
  quoteSnapshot: QuotationParts & {
    durationDays: number;
    proposedStartDate: string;
    validUntil: string;
    notes: string | null;
    terms: string | null;
    acceptedAt: string;
  };
  assignedTo: string | null;
  scheduledStart: string | null;
  cancelledBy: 'customer' | 'business' | null;
  cancelReason: string | null;
  customerConfirmedAt: string | null;
  createdAt: string;
  requestCreatedAt: string;
  quotationReceivedAt: string;
  title: string;
  serviceName: string;
  categoryName: string;
  stateName: string;
  lgaName: string;
  neighbourhood: string;
  streetAddress: string;
  landmark: string | null;
  customerName: string;
  customerPhone: string;
  businessId: string;
  businessName: string;
  businessPhone: string;
    paidKobo: number;
  businessCanReceivePayments: boolean;
}

export interface BookingHistoryItem {
  status: string;
  note: string | null;
  createdAt: string;
  changedByName: string | null;
}

export interface BookingDetail {
  booking: Booking;
  history: BookingHistoryItem[];
}