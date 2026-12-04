import { env } from '../config/env';
import * as events from '../database/repositories/event.repository';
import {
  bookingConfirmedEmail,
  newQuotationEmail,
  verificationUpdateEmail,
} from '../templates/emailTemplates';
import { formatNaira } from '../utils/money';
import { sendEmail } from './email.service';
import { notifyUser, safely } from './notification.service';

const url = (path: string): string => `${env.FRONTEND_URL}${path}`;

const BOOKING_LABELS: Record<string, string> = {
  confirmed: 'Booking confirmed',
  professional_assigned: 'A professional has been assigned',
  on_the_way: 'Your professional is on the way',
  work_started: 'Work has started',
  in_progress: 'Work is in progress',
  work_completed: 'Work is complete. Please confirm it',
};

/** A new request reaches every matching business. */
export const onRequestCreated = (requestId: string) =>
  safely('onRequestCreated', async () => {
    const [summary, recipients] = await Promise.all([events.getRequestSummary(requestId), events.listRecipientUsers(requestId)]);
    if (!summary) return;
    for (const recipient of recipients) {
      await notifyUser({
        userId: recipient.userId,
        type: 'new_request',
        title: summary.isEmergency ? 'Emergency request near you' : 'New job request',
        body: `${summary.title} · ${summary.serviceName} in ${summary.neighbourhood}, ${summary.lgaName}`,
        link: `/business/requests/${requestId}`,
      });
    }
  });

/** The customer hears about every new quotation, by notification and email. */
export const onQuotationSubmitted = (quotationId: string) =>
  safely('onQuotationSubmitted', async () => {
    const ctx = await events.getQuotationContext(quotationId);
    if (!ctx) return;
    const link = `/customer/requests/${ctx.requestId}`;
    await notifyUser({
      userId: ctx.customerId,
      type: 'new_quotation',
      title: `New quotation from ${ctx.businessName}`,
      body: `${formatNaira(ctx.totalKobo)} for "${ctx.requestTitle}"`,
      link,
    });
    await sendEmail({
      to: ctx.customerEmail,
      ...newQuotationEmail(ctx.customerName, { businessName: ctx.businessName, requestTitle: ctx.requestTitle, total: formatNaira(ctx.totalKobo) }, url(link)),
    });
  });

/** The winner is told it won. Businesses that were not chosen are told too. */
export const onQuotationAccepted = (bookingId: string, losers: { userId: string; businessName: string }[]) =>
  safely('onQuotationAccepted', async () => {
    const booking = await events.getBookingContext(bookingId);
    if (!booking) return;
    await notifyUser({
      userId: booking.businessUserId,
      type: 'quotation_accepted',
      title: 'Your quotation was accepted',
      body: `${booking.customerName} booked you for "${booking.title}"`,
      link: `/business/bookings/${bookingId}`,
    });
    for (const loser of losers) {
      await notifyUser({
        userId: loser.userId,
        type: 'quotation_rejected',
        title: 'Not selected this time',
        body: `The customer chose another quotation for "${booking.title}"`,
        link: `/business/requests/${booking.requestId}`,
      });
    }
  });

export const onQuotationRejected = (quotationId: string) =>
  safely('onQuotationRejected', async () => {
    const ctx = await events.getQuotationContext(quotationId);
    if (!ctx) return;
    await notifyUser({
      userId: ctx.businessUserId,
      type: 'quotation_rejected',
      title: 'Your quotation was declined',
      body: `For "${ctx.requestTitle}"`,
      link: `/business/requests/${ctx.requestId}`,
    });
  });

/** Progress updates go to the customer. "Confirmed" also sends an email. */
export const onBookingStatusChanged = (bookingId: string, status: string) =>
  safely('onBookingStatusChanged', async () => {
    const booking = await events.getBookingContext(bookingId);
    const label = BOOKING_LABELS[status];
    if (!booking || !label) return;
    const link = `/customer/bookings/${bookingId}`;
    await notifyUser({
      userId: booking.customerId,
      type: 'booking_update',
      title: label,
      body: `${booking.businessName} · "${booking.title}"`,
      link,
    });
    if (status === 'confirmed') {
      await sendEmail({
        to: booking.customerEmail,
        ...bookingConfirmedEmail(booking.customerName, { businessName: booking.businessName, title: booking.title, start: booking.scheduledStart }, url(link)),
      });
    }
  });

export const onJobConfirmed = (bookingId: string) =>
  safely('onJobConfirmed', async () => {
    const booking = await events.getBookingContext(bookingId);
    if (!booking) return;
    await notifyUser({
      userId: booking.businessUserId,
      type: 'job_confirmed',
      title: 'The customer confirmed the job',
      body: `${booking.customerName} confirmed "${booking.title}" is complete`,
      link: `/business/bookings/${bookingId}`,
    });
  });

export const onBookingCancelled = (bookingId: string, by: 'customer' | 'business') =>
  safely('onBookingCancelled', async () => {
    const booking = await events.getBookingContext(bookingId);
    if (!booking) return;
    const toCustomer = by === 'business';
    await notifyUser({
      userId: toCustomer ? booking.customerId : booking.businessUserId,
      type: 'booking_cancelled',
      title: 'A booking was cancelled',
      body: `${toCustomer ? booking.businessName : booking.customerName} cancelled "${booking.title}"`,
      link: `/${toCustomer ? 'customer' : 'business'}/bookings/${bookingId}`,
    });
  });

/** Both sides hear about a successful payment. (The receipt email is sent by the payment service.) */
export const onPaymentApplied = (paymentId: string) =>
  safely('onPaymentApplied', async () => {
    const payment = await events.getPaymentContext(paymentId);
    if (!payment || payment.status !== 'success') return;
    await notifyUser({
      userId: payment.businessUserId,
      type: 'payment_received',
      title: 'Payment received',
      body: `${formatNaira(payment.amountKobo)} for "${payment.title}"`,
      link: '/business/earnings',
    });
    await notifyUser({
      userId: payment.customerId,
      type: 'payment_received',
      title: 'Payment successful',
      body: `${formatNaira(payment.amountKobo)} for "${payment.title}"`,
      link: '/customer/payments',
    });
  });

/** Verification decisions notify and email the business owner. */
export const onVerificationReviewed = (businessId: string, decision: 'approve' | 'reject', notes: string | null, badges: string[]) =>
  safely('onVerificationReviewed', async () => {
    const owner = await events.getBusinessUser(businessId);
    if (!owner) return;
    const approved = decision === 'approve';
    await notifyUser({
      userId: owner.userId,
      type: 'verification_update',
      title: approved ? 'Your business was verified' : 'Verification needs changes',
      body: approved ? 'Your badges are now showing on your profile.' : notes,
      link: '/business/verification',
    });
    await sendEmail({
      to: owner.ownerEmail,
      ...verificationUpdateEmail(owner.ownerName, { approved, notes, badges }, url('/business/verification')),
    });
  });