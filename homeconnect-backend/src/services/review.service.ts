import { withTransaction, type Db } from '../database/pool';
import * as bookings from '../database/repositories/booking.repository';
import * as businesses from '../database/repositories/business.repository';
import * as reviews from '../database/repositories/review.repository';
import { AppError } from '../utils/AppError';
import { publicName } from '../utils/names';
import { qualifiesAsTopRated } from '../utils/ratings';
import type { SubmitReviewInput } from '../validators/review.validators';
import { logActivity } from './activity.service';
import { onReviewResponded, onReviewSubmitted } from './events.trust.service';

const PAGE_SIZE = 10;

/** Recalculates the business's average and count, and adds or removes the Top Rated badge. */
export async function refreshRating(businessId: string, d?: Db) {
  const { average, count } = await reviews.recomputeRating(businessId, d);
  await reviews.syncTopRatedBadge(businessId, qualifiesAsTopRated(average, count), d);
  return { average, count };
}

// ---------- Customer ----------

export async function submit(customerId: string, bookingId: string, input: SubmitReviewInput) {
  const booking = await bookings.findById(bookingId);
  if (!booking || booking.customerId !== customerId) throw AppError.notFound('Booking not found');
  if (booking.status !== 'customer_confirmed') {
    throw AppError.conflict('You can review a job after you have confirmed that it was completed');
  }

  let reviewId: string;
  try {
    reviewId = await withTransaction(async (tx) => {
      const id = await reviews.insertReview(
        { bookingId, customerId, businessId: booking.businessId, rating: input.rating, comment: input.comment },
        tx,
      );
      await refreshRating(booking.businessId, tx);
      return id;
    });
  } catch (error) {
    if ((error as { code?: string }).code === '23505') throw AppError.conflict('You have already reviewed this job');
    throw error;
  }

  void onReviewSubmitted(reviewId);
  const created = await reviews.findByBooking(customerId, bookingId);
  if (!created) throw AppError.notFound('Review not found');
  return created;
}

export async function reviewForBooking(customerId: string, bookingId: string) {
  const booking = await bookings.findById(bookingId);
  if (!booking || booking.customerId !== customerId) throw AppError.notFound('Booking not found');
  return reviews.findByBooking(customerId, bookingId);
}

export async function myReviews(customerId: string) {
  const [list, awaiting] = await Promise.all([reviews.listByCustomer(customerId), reviews.listAwaiting(customerId)]);
  return { reviews: list, awaiting };
}

// ---------- Public ----------

export async function publicReviews(businessId: string, page: number) {
  if (!(await businesses.findActiveById(businessId))) throw AppError.notFound('Business not found');
  const [summary, rows] = await Promise.all([
    reviews.summary(businessId),
    reviews.listPublic(businessId, PAGE_SIZE, (page - 1) * PAGE_SIZE),
  ]);
  return {
    summary,
    reviews: rows.map(({ reviewerFullName, ...rest }) => ({ ...rest, reviewerName: publicName(reviewerFullName) })),
    meta: { page, pageSize: PAGE_SIZE, total: summary.count, totalPages: Math.max(1, Math.ceil(summary.count / PAGE_SIZE)) },
  };
}

// ---------- Business ----------

async function requireBusiness(userId: string) {
  const business = await businesses.findByUserId(userId);
  if (!business) throw AppError.notFound('Business profile not found');
  return business;
}

export async function businessReviews(userId: string) {
  const business = await requireBusiness(userId);
  const rows = await reviews.listForBusiness(business.id, userId);
  return rows.map(({ reviewerFullName, ...rest }) => ({ ...rest, reviewerName: publicName(reviewerFullName) }));
}

async function ownReview(userId: string, reviewId: string) {
  const review = await reviews.findById(reviewId);
  if (!review || review.businessUserId !== userId) throw AppError.notFound('Review not found');
  return review;
}

export async function respond(userId: string, reviewId: string, body: string): Promise<void> {
  const review = await ownReview(userId, reviewId);
  if (review.status !== 'published') throw AppError.conflict('This review is not public, so it cannot be answered');
  if (review.businessResponse) throw AppError.conflict('You have already replied to this review');
  await reviews.setResponse(reviewId, body);
  void onReviewResponded(reviewId);
}

export async function report(userId: string, reviewId: string, reason: string): Promise<void> {
  await ownReview(userId, reviewId);
  try {
    await reviews.insertReport(reviewId, userId, reason);
  } catch (error) {
    if ((error as { code?: string }).code === '23505') throw AppError.conflict('You have already reported this review');
    throw error;
  }
}

// ---------- Admin moderation ----------

export async function adminList(filters: { status?: string | undefined; reported?: boolean }, page: number) {
  const pageSize = 20;
  const rows = await reviews.listForAdmin(
    { status: filters.status === 'published' || filters.status === 'hidden' ? filters.status : null, reportedOnly: filters.reported === true },
    pageSize,
    (page - 1) * pageSize,
  );
  const total = rows[0]?.total ?? 0;
  return {
    reviews: rows.map(({ total: _total, ...row }) => row),
    meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  };
}

export const reportsFor = (reviewId: string) => reviews.listReports(reviewId);

export async function hide(adminId: string, reviewId: string, reason: string): Promise<void> {
  const review = await reviews.findById(reviewId);
  if (!review) throw AppError.notFound('Review not found');
  await withTransaction(async (tx) => {
    await reviews.setStatus(reviewId, 'hidden', adminId, reason, tx);
    await reviews.resolveOpenReportsFor(reviewId, 'upheld', adminId, tx);
    await refreshRating(review.businessId, tx);
  });
  await logActivity({ actorId: adminId, actorRole: 'admin', action: 'review.hidden', entityType: 'review', entityId: reviewId, details: { reason } });
}

export async function restore(adminId: string, reviewId: string): Promise<void> {
  const review = await reviews.findById(reviewId);
  if (!review) throw AppError.notFound('Review not found');
  await withTransaction(async (tx) => {
    await reviews.setStatus(reviewId, 'published', null, null, tx);
    await refreshRating(review.businessId, tx);
  });
  await logActivity({ actorId: adminId, actorRole: 'admin', action: 'review.restored', entityType: 'review', entityId: reviewId });
}

export async function resolveReport(adminId: string, reportId: string, decision: 'uphold' | 'dismiss'): Promise<void> {
  const report = await reviews.findReport(reportId);
  if (!report) throw AppError.notFound('Report not found');
  if (report.status !== 'open') throw AppError.conflict('This report has already been decided');

  if (decision === 'uphold') {
    await hide(adminId, report.reviewId, 'Hidden after a report was upheld');
  } else {
    await reviews.resolveReport(reportId, 'dismissed', adminId);
    await logActivity({ actorId: adminId, actorRole: 'admin', action: 'review.report_dismissed', entityType: 'review', entityId: report.reviewId });
  }
}