import type { BookingStatus } from '@/types/jobs';

export type BusinessStep = 'confirmed' | 'professional_assigned' | 'on_the_way' | 'work_started' | 'in_progress' | 'work_completed';

export const BUSINESS_NEXT: Record<BookingStatus, BusinessStep[]> = {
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

const CANCELLABLE: BookingStatus[] = ['quotation_accepted', 'confirmed', 'professional_assigned'];
export const canCancelBooking = (status: BookingStatus): boolean => CANCELLABLE.includes(status);