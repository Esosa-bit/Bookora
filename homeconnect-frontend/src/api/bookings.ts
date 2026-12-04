import { apiClient } from './client';
import type { Booking, BookingDetail } from '@/types/jobs';

export type BookingRole = 'customer' | 'business';

export async function fetchBookings(role: BookingRole): Promise<Booking[]> {
  return (await apiClient.get(`/${role}/bookings`)).data.data.bookings as Booking[];
}

export async function fetchBooking(role: BookingRole, id: string): Promise<BookingDetail> {
  return (await apiClient.get(`/${role}/bookings/${id}`)).data.data as BookingDetail;
}

export async function cancelBooking(role: BookingRole, id: string, reason: string): Promise<BookingDetail> {
  return (await apiClient.post(`/${role}/bookings/${id}/cancel`, { reason })).data.data as BookingDetail;
}

export async function confirmCompletion(id: string): Promise<BookingDetail> {
  return (await apiClient.post(`/customer/bookings/${id}/confirm`)).data.data as BookingDetail;
}

export async function setBookingStatus(
  id: string,
  input: { status: string; note: string; assignedTo: string },
): Promise<BookingDetail> {
  const body = { status: input.status, note: input.note || undefined, assignedTo: input.assignedTo || undefined };
  return (await apiClient.post(`/business/bookings/${id}/status`, body)).data.data as BookingDetail;
}