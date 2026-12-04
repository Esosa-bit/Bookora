import { apiClient } from './client';
import type { AdminReview, ListMeta, Refund, ReviewReport } from '@/types/trust';

export async function fetchAdminReviews(filter: 'all' | 'reported' | 'hidden', page: number): Promise<{ reviews: AdminReview[]; meta: ListMeta }> {
  const params = { page, ...(filter === 'reported' ? { reported: 'true' } : filter === 'hidden' ? { status: 'hidden' } : {}) };
  const response = await apiClient.get('/admin/reviews', { params });
  return { reviews: response.data.data.reviews, meta: response.data.meta };
}

export async function fetchReviewReports(reviewId: string): Promise<ReviewReport[]> {
  return (await apiClient.get(`/admin/reviews/${reviewId}/reports`)).data.data.reports as ReviewReport[];
}

export async function hideReview(id: string, reason: string): Promise<void> {
  await apiClient.post(`/admin/reviews/${id}/hide`, { reason });
}

export async function restoreReview(id: string): Promise<void> {
  await apiClient.post(`/admin/reviews/${id}/restore`);
}

export async function resolveReviewReport(reportId: string, decision: 'uphold' | 'dismiss'): Promise<void> {
  await apiClient.post(`/admin/review-reports/${reportId}/resolve`, { decision });
}

export async function fetchRefunds(paymentId: string): Promise<Refund[]> {
  return (await apiClient.get(`/admin/payments/${paymentId}/refunds`)).data.data.refunds as Refund[];
}

export async function initiateRefund(paymentId: string, input: { amountKobo: number; reason: string }): Promise<Refund[]> {
  return (await apiClient.post(`/admin/payments/${paymentId}/refunds/initiate`, input)).data.data.refunds as Refund[];
}