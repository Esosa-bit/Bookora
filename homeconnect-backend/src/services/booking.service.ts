import { withTransaction } from '../database/pool';
import * as businesses from '../database/repositories/business.repository';
import * as bookings from '../database/repositories/booking.repository';
import { AppError } from '../utils/AppError';
import { canBusinessMove, canCancel, canCustomerConfirm } from '../utils/bookingStatus';
import type { BookingStatusInput } from '../validators/booking.validators';
import * as payments from '../database/repositories/payment.repository';
import { onBookingCancelled, onBookingStatusChanged, onJobConfirmed } from './events.service';

async function requireBusiness(userId: string) {
  const business = await businesses.findByUserId(userId);
  if (!business) throw AppError.notFound('Business profile not found');
  return business;
}

export const listForCustomer = (userId: string) => bookings.listForCustomer(userId);

export async function listForBusiness(userId: string) {
  const business = await requireBusiness(userId);
  return bookings.listForBusiness(business.id);
}

/** A booking can only be opened by its two parties. Everyone else gets "not found". */
export async function getForParticipant(userId: string, role: 'customer' | 'business', id: string) {
  const booking = await bookings.findById(id);
  const isParty = booking && (role === 'customer' ? booking.customerId === userId : booking.businessUserId === userId);
  if (!booking || !isParty) throw AppError.notFound('Booking not found');
  return { booking, history: await bookings.listHistory(id) };
}

export async function updateStatus(userId: string, bookingId: string, input: BookingStatusInput) {
  await withTransaction(async (tx) => {
    const booking = await bookings.lockById(bookingId, tx);
    if (!booking || booking.businessUserId !== userId) throw AppError.notFound('Booking not found');

    if (!canBusinessMove(booking.status, input.status)) {
      throw AppError.conflict('That step cannot be set from the current status');
    }
    await bookings.setStatus(bookingId, input.status, input.assignedTo ? input.assignedTo : null, tx);
    await bookings.addHistory(bookingId, input.status, userId, input.note ? input.note : null, tx);
  });
  void onBookingStatusChanged(bookingId, input.status);
  return getForParticipant(userId, 'business', bookingId);
}

/** The customer confirms the job is done. This is the moment a review becomes possible (Phase 8). */
export async function confirmCompletion(customerId: string, bookingId: string) {
  await withTransaction(async (tx) => {
    const booking = await bookings.lockById(bookingId, tx);
    if (!booking || booking.customerId !== customerId) throw AppError.notFound('Booking not found');
    if (!canCustomerConfirm(booking.status)) throw AppError.conflict('The business has not marked the work as completed yet');

    await bookings.setCustomerConfirmed(bookingId, tx);
    await bookings.addHistory(bookingId, 'customer_confirmed', customerId, null, tx);
    await bookings.incrementCompletedJobs(booking.businessId, tx); // feeds the search ranking
  });
  void onJobConfirmed(bookingId);
  return getForParticipant(customerId, 'customer', bookingId);
}

export async function cancel(userId: string, role: 'customer' | 'business', bookingId: string, reason: string) {
  await withTransaction(async (tx) => {
    const booking = await bookings.lockById(bookingId, tx);
    const isParty = booking && (role === 'customer' ? booking.customerId === userId : booking.businessUserId === userId);
    if (!booking || !isParty) throw AppError.notFound('Booking not found');

    if (!canCancel(booking.status)) {
      throw AppError.conflict('This booking can no longer be cancelled. If there is a problem, raise a dispute.');
    }
    await bookings.setCancelled(bookingId, role, reason, tx);
    await bookings.addHistory(bookingId, 'cancelled', userId, reason, tx);
        // Refunds are never automatic. If money was paid, an admin reviews it.
    await payments.flagPaidForReview(bookingId, 'Booking cancelled after payment', tx);
  });
  void onBookingCancelled(bookingId, role);
  return getForParticipant(userId, role, bookingId);
}