export const BOOKING_STATUSES = [
  'quotation_accepted',
  'confirmed',
  'professional_assigned',
  'on_the_way',
  'work_started',
  'in_progress',
  'work_completed',
  'customer_confirmed',
  'cancelled',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** The statuses a business may set. `customer_confirmed` belongs to the customer only. */
export const BUSINESS_SETTABLE = [
  'confirmed',
  'professional_assigned',
  'on_the_way',
  'work_started',
  'in_progress',
  'work_completed',
] as const;

const NEXT: Record<BookingStatus, BookingStatus[]> = {
  quotation_accepted: ['confirmed'],
  confirmed: ['professional_assigned', 'on_the_way'],
  professional_assigned: ['on_the_way'],
  on_the_way: ['work_started'],
  work_started: ['in_progress', 'work_completed'],
  in_progress: ['work_completed'],
  work_completed: [],
  customer_confirmed: [],
  cancelled: [],
};

export const nextStatuses = (from: BookingStatus): BookingStatus[] => NEXT[from];

export const canBusinessMove = (from: BookingStatus, to: BookingStatus): boolean =>
  (BUSINESS_SETTABLE as readonly string[]).includes(to) && NEXT[from].includes(to);

/** Cancelling stops once the professional is on the way. After that, use a dispute (Phase 8). */
const CANCELLABLE: BookingStatus[] = ['quotation_accepted', 'confirmed', 'professional_assigned'];
export const canCancel = (status: BookingStatus): boolean => CANCELLABLE.includes(status);

export const canCustomerConfirm = (status: BookingStatus): boolean => status === 'work_completed';