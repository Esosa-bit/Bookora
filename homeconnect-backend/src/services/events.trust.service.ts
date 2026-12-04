import * as bookings from '../database/repositories/event.repository';
import * as disputes from '../database/repositories/dispute.repository';
import * as reviews from '../database/repositories/review.repository';
import { notifyUser, safely } from './notification.service';

type Role = 'customer' | 'business' | 'admin';

export const onReviewSubmitted = (reviewId: string) =>
  safely('onReviewSubmitted', async () => {
    const review = await reviews.findById(reviewId);
    if (!review) return;
    const booking = await bookings.getBookingContext(review.bookingId);
    if (!booking) return;
    await notifyUser({
      userId: review.businessUserId,
      type: 'review_received',
      title: `New ${review.rating}-star review`,
      body: `${booking.customerName} reviewed "${booking.title}"`,
      link: '/business/reviews',
    });
  });

export const onReviewResponded = (reviewId: string) =>
  safely('onReviewResponded', async () => {
    const review = await reviews.findById(reviewId);
    if (!review) return;
    const booking = await bookings.getBookingContext(review.bookingId);
    if (!booking) return;
    await notifyUser({
      userId: review.customerId,
      type: 'review_response',
      title: `${booking.businessName} replied to your review`,
      body: `About "${booking.title}"`,
      link: '/customer/reviews',
    });
  });

/** The other party hears about it, and so does every admin. */
export const onDisputeOpened = (disputeId: string, openerRole: 'customer' | 'business') =>
  safely('onDisputeOpened', async () => {
    const dispute = await disputes.findDetail(disputeId);
    if (!dispute) return;
    const otherIsCustomer = openerRole === 'business';
    await notifyUser({
      userId: otherIsCustomer ? dispute.customerId : dispute.businessUserId,
      type: 'dispute_opened',
      title: 'A dispute was opened about a booking',
      body: `"${dispute.bookingTitle}". You can add your side and any evidence.`,
      link: `/${otherIsCustomer ? 'customer' : 'business'}/disputes/${disputeId}`,
    });
    for (const adminId of await disputes.listActiveAdminIds()) {
      await notifyUser({
        userId: adminId,
        type: 'dispute_opened',
        title: 'New dispute to review',
        body: `"${dispute.bookingTitle}"`,
        link: `/admin/disputes/${disputeId}`,
      });
    }
  });

/** A new message in a dispute goes to the other people involved (admin replies go to both parties). */
export const onDisputeMessage = (disputeId: string, authorRole: Role) =>
  safely('onDisputeMessage', async () => {
    const dispute = await disputes.findDetail(disputeId);
    if (!dispute) return;
    const targets: { userId: string; role: 'customer' | 'business' }[] = [];
    if (authorRole !== 'customer') targets.push({ userId: dispute.customerId, role: 'customer' });
    if (authorRole !== 'business') targets.push({ userId: dispute.businessUserId, role: 'business' });
    for (const target of targets) {
      await notifyUser({
        userId: target.userId,
        type: 'dispute_update',
        title: 'New message in a dispute',
        body: `"${dispute.bookingTitle}"`,
        link: `/${target.role}/disputes/${disputeId}`,
      });
    }
  });

export const onDisputeTaken = (disputeId: string) =>
  safely('onDisputeTaken', async () => {
    const dispute = await disputes.findDetail(disputeId);
    if (!dispute) return;
    for (const target of [
      { userId: dispute.customerId, role: 'customer' },
      { userId: dispute.businessUserId, role: 'business' },
    ]) {
      await notifyUser({
        userId: target.userId,
        type: 'dispute_update',
        title: 'Our team is reviewing your dispute',
        body: `"${dispute.bookingTitle}"`,
        link: `/${target.role}/disputes/${disputeId}`,
      });
    }
  });

export const onDisputeResolved = (disputeId: string) =>
  safely('onDisputeResolved', async () => {
    const dispute = await disputes.findDetail(disputeId);
    if (!dispute) return;
    for (const target of [
      { userId: dispute.customerId, role: 'customer' },
      { userId: dispute.businessUserId, role: 'business' },
    ]) {
      await notifyUser({
        userId: target.userId,
        type: 'dispute_update',
        title: 'A dispute decision was recorded',
        body: `"${dispute.bookingTitle}"`,
        link: `/${target.role}/disputes/${disputeId}`,
      });
    }
  });