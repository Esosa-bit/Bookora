import type { BookingStatus, PreferredTime, QuotationStatus, RequestStatus } from '@/types/jobs';

export type Tone = 'slate' | 'blue' | 'green' | 'amber' | 'red';

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  open: 'Open',
  booked: 'Booked',
  cancelled: 'Cancelled',
};
export const requestTone = (s: RequestStatus): Tone => (s === 'open' ? 'blue' : s === 'booked' ? 'green' : 'slate');

export const QUOTATION_STATUS_LABELS: Record<QuotationStatus, string> = {
  submitted: 'Pending',
  accepted: 'Accepted',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
};
export const quotationTone = (s: QuotationStatus): Tone =>
  s === 'accepted' ? 'green' : s === 'submitted' ? 'blue' : s === 'rejected' ? 'red' : 'slate';

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  quotation_accepted: 'Quotation Accepted',
  confirmed: 'Booking Confirmed',
  professional_assigned: 'Professional Assigned',
  on_the_way: 'Professional on the Way',
  work_started: 'Work Started',
  in_progress: 'Work in Progress',
  work_completed: 'Work Completed',
  customer_confirmed: 'Customer Confirmation',
  cancelled: 'Cancelled',
};
export const bookingTone = (s: BookingStatus): Tone =>
  s === 'customer_confirmed' ? 'green' : s === 'cancelled' ? 'red' : s === 'work_completed' ? 'amber' : 'blue';

export const PREFERRED_TIME_LABELS: Record<PreferredTime, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  flexible: 'Flexible',
};