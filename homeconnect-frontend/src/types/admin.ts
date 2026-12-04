import type { ListMeta } from '@/types/trust';

export interface Overview {
  customers: number;
  businesses: number;
  verifiedBusinesses: number;
  openRequests: number;
  activeBookings: number;
  openDisputes: number;
  openTickets: number;
  pendingVerifications: number;
  reportedReviews: number;
  paymentsNeedingReview: number;
  grossKobo: number;
  commissionKobo: number;
  averageRating: number | null;
}

export interface DayPoint {
  day: string;
  signups: number;
  requests: number;
  bookings: number;
  paidKobo: number;
}

export interface ReportData {
  days: number;
  series: DayPoint[];
  topCategories: { name: string; requests: number }[];
  bookingsByStatus: { status: string; count: number }[];
}

export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  status: 'active' | 'suspended';
  emailVerified: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  businessId: string | null;
  businessName: string | null;
  verificationStatus: string | null;
  ratingAvg: number | null;
  ratingCount: number | null;
  completedJobs: number | null;
}

export interface AdminBooking {
  id: string;
  title: string;
  status: string;
  agreedTotalKobo: number;
  paidKobo: number;
  customerName: string;
  businessName: string;
  createdAt: string;
}

export interface AdminQuotation {
  id: string;
  requestTitle: string;
  businessName: string;
  status: string;
  totalKobo: number;
  validUntil: string;
  createdAt: string;
}

export interface AdminCategory {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  services: { id: number; name: string; description: string | null; isActive: boolean }[];
}

export interface AdminState {
  id: number;
  code: string;
  name: string;
  isActive: boolean;
  lgaCount: number;
  businessCount: number;
}

export interface AdminLga {
  id: number;
  name: string;
  isActive: boolean;
  neighbourhoodCount: number;
}

export interface Faq {
  id: number;
  question: string;
  answer: string;
  category: string;
  sortOrder: number;
  isPublished: boolean;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: string;
  recipientCount: number;
  createdAt: string;
}

export interface Plan {
  id: number;
  code: string;
  name: string;
  priceKobo: number;
  featuredSlots: number;
  description: string | null;
  isActive: boolean;
}

export interface Featured {
  id: string;
  businessId: string;
  businessName: string;
  startsOn: string;
  endsOn: string;
  note: string | null;
  state: 'upcoming' | 'active' | 'ended';
}

export interface Ticket {
  id: string;
  userId: string | null;
  contactName: string;
  contactEmail: string;
  subject: string;
  category: string;
  status: 'open' | 'in_progress' | 'closed';
  source: 'help' | 'contact_form';
  createdAt: string;
  updatedAt: string;
}

export interface TicketMessage {
  id: number;
  authorName: string;
  authorRole: 'user' | 'admin' | 'guest';
  body: string;
  createdAt: string;
}

export interface ActivityEntry {
  id: number;
  actorName: string | null;
  actorRole: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface PlatformSettings {
  siteName: string;
  supportEmail: string;
  supportPhone: string;
  officeAddress: string;
}

export interface Paged<T> {
  items: T[];
  meta: ListMeta;
}