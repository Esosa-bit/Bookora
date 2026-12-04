import { withTransaction } from '../database/pool';
import * as businesses from '../database/repositories/business.repository';
import * as bookings from '../database/repositories/booking.repository';
import * as quotations from '../database/repositories/quotation.repository';
import * as requests from '../database/repositories/request.repository';
import { AppError } from '../utils/AppError';
import { quotationTotal } from '../utils/quotation';
import type { QuotationInput } from '../validators/quotation.validators';
import * as eventsRepo from '../database/repositories/event.repository';
import { onQuotationAccepted, onQuotationRejected, onQuotationSubmitted } from './events.service';

async function requireBusiness(userId: string) {
  const business = await businesses.findByUserId(userId);
  if (!business) throw AppError.notFound('Business profile not found');
  return business;
}

export async function listForBusiness(userId: string) {
  const business = await requireBusiness(userId);
  return quotations.listForBusiness(business.id);
}

/** Send a quotation, or revise the one already sent. The total is calculated here, never trusted. */
export async function submit(userId: string, requestId: string, input: QuotationInput) {
  const business = await requireBusiness(userId);
  const recipient = await requests.findRecipient(requestId, business.id);
  if (!recipient) throw AppError.notFound('Request not found');

  const visible = await requests.findBusinessRequest(business.id, requestId);
  if (visible?.requestStatus !== 'open') throw AppError.conflict('This request is no longer open for quotations');

  const quotationId = await withTransaction(async (tx) => {
    const id = await quotations.upsertQuotation(requestId, business.id, quotationTotal(input), input, tx);
    if (!id) throw AppError.conflict('This quotation has already been decided and cannot be changed');
    await requests.setRecipientStatus(requestId, business.id, 'quoted', null, tx);
    return id;
  });

    const saved = await quotations.findById(quotationId);
  if (!saved) throw AppError.notFound('Quotation not found');
  void onQuotationSubmitted(saved.id);
  return saved;
}

export async function withdraw(userId: string, quotationId: string): Promise<void> {
  const business = await requireBusiness(userId);
  const quotation = await quotations.findById(quotationId);
  if (!quotation || quotation.businessId !== business.id) throw AppError.notFound('Quotation not found');
  if (quotation.status !== 'submitted') throw AppError.conflict('Only a pending quotation can be withdrawn');
  await quotations.setStatus(quotationId, 'withdrawn');
}

/**
 * The customer accepts a quotation. Everything happens in ONE transaction:
 * lock, check, accept, close the others, mark the request booked, create the frozen booking.
 */
export async function accept(customerId: string, quotationId: string): Promise<{ bookingId: string }> {
  const preview = await quotations.findById(quotationId);
  if (!preview) throw AppError.notFound('Quotation not found');

  const { bookingId, losers } = await withTransaction(async (tx) => {
    // Always lock the request first, then the quotation, so two actions can never deadlock.
    const request = await requests.lockRequest(preview.requestId, tx);
    if (!request || request.customerId !== customerId) throw AppError.notFound('Quotation not found');
    const quotation = await quotations.lockById(quotationId, tx);
    if (!quotation) throw AppError.notFound('Quotation not found');

    if (request.status !== 'open') throw AppError.conflict('This request is no longer open');
    if (quotation.status !== 'submitted') throw AppError.conflict('This quotation is no longer available');
    if (quotation.expired) throw AppError.conflict('This quotation has expired. Ask the business to send a new one.');

    // Remember who is about to lose, so they can be told once the booking is safely saved.
    const others = await eventsRepo.listOtherOpenBidders(request.id, quotation.id, tx);

    await quotations.setStatus(quotation.id, 'accepted', tx);
    await quotations.rejectOthers(request.id, quotation.id, tx);
    await requests.setRequestStatus(request.id, 'booked', tx);

    // The agreement is frozen here. Nothing the business edits later can change it.
    const snapshot = {
      quotationId: quotation.id,
      labourKobo: quotation.labourKobo,
      materialsKobo: quotation.materialsKobo,
      transportKobo: quotation.transportKobo,
      otherKobo: quotation.otherKobo,
      otherDescription: quotation.otherDescription,
      totalKobo: quotation.totalKobo,
      durationDays: quotation.durationDays,
      proposedStartDate: quotation.proposedStartDate,
      validUntil: quotation.validUntil,
      notes: quotation.notes,
      terms: quotation.terms,
      acceptedAt: new Date().toISOString(),
    };

    const newBookingId = await bookings.insertBooking(
      {
        requestId: request.id,
        quotationId: quotation.id,
        customerId,
        businessId: quotation.businessId,
        agreedTotalKobo: quotation.totalKobo,
        snapshot,
        scheduledStart: quotation.proposedStartDate,
      },
      tx,
    );
    await bookings.addHistory(newBookingId, 'quotation_accepted', customerId, null, tx);
    return { bookingId: newBookingId, losers: others };
  });

  void onQuotationAccepted(bookingId, losers);
  return { bookingId };
}

export async function reject(customerId: string, quotationId: string): Promise<void> {
  const quotation = await quotations.findById(quotationId);
  if (!quotation) throw AppError.notFound('Quotation not found');

  const request = await requests.findCustomerRequest(customerId, quotation.requestId);
  if (!request) throw AppError.notFound('Quotation not found');
  if (request.status !== 'open') throw AppError.conflict('This request is no longer open');
  if (quotation.status !== 'submitted') throw AppError.conflict('This quotation has already been decided');

  await quotations.setStatus(quotationId, 'rejected');
    void onQuotationRejected(quotationId);
}