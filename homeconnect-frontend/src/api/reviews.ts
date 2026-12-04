import { apiClient } from './client';
import type { AwaitingReview, BusinessReview, ListMeta, MyReview, PublicReview, ReviewSummary } from '@/types/trust';

export async function fetchMyReviews(): Promise<{ reviews: MyReview[]; awaiting: AwaitingReview[] }> {
  return (await apiClient.get('/customer/reviews')).data.data;
}

export async function fetchBookingReview(bookingId: string): Promise<MyReview | null> {
  return (await apiClient.get(`/customer/bookings/${bookingId}/review`)).data.data.review as MyReview | null;
}

export async function submitReview(bookingId: string, input: { rating: number; comment: string }): Promise<MyReview> {
  return (await apiClient.post(`/customer/bookings/${bookingId}/review`, input)).data.data.review as MyReview;
}

export async function fetchPublicReviews(
  businessId: string,
  page: number,
): Promise<{ summary: ReviewSummary; reviews: PublicReview[]; meta: ListMeta }> {
  const response = await apiClient.get(`/businesses/${businessId}/reviews`, { params: { page } });
  return { ...response.data.data, meta: response.data.meta } as { summary: ReviewSummary; reviews: PublicReview[]; meta: ListMeta };
}

export async function fetchBusinessReviews(): Promise<BusinessReview[]> {
  return (await apiClient.get('/business/reviews')).data.data.reviews as BusinessReview[];
}

export async function respondToReview(id: string, body: string): Promise<void> {
  await apiClient.post(`/business/reviews/${id}/response`, { body });
}

export async function reportReview(id: string, reason: string): Promise<void> {
  await apiClient.post(`/business/reviews/${id}/report`, { reason });
}