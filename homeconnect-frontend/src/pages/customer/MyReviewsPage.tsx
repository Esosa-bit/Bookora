import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '@/api/client';
import { fetchMyReviews } from '@/api/reviews';
import { StarDisplay } from '@/components/StarRating';
import { StatusBadge } from '@/components/StatusBadge';

export function MyReviewsPage() {
  const { data, isPending, isError, error } = useQuery({ queryKey: ['customer', 'reviews'], queryFn: fetchMyReviews });

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">Reviews and ratings</h1>
      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}

      {data && data.awaiting.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-semibold text-slate-900">Waiting for your review</h2>
          <ul className="space-y-2">
            {data.awaiting.map((item) => (
              <li key={item.bookingId} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm">
                <span>
                  <strong>{item.title}</strong> with {item.businessName}
                </span>
                <Link to={`/customer/bookings/${item.bookingId}`} className="font-semibold text-brand-700 hover:underline">
                  Write a review
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {data && (
        <div className="space-y-2">
          <h2 className="font-semibold text-slate-900">Your reviews</h2>
          {data.reviews.length === 0 && <p className="text-sm text-slate-600">You have not written a review yet.</p>}
          <ul className="space-y-3">
            {data.reviews.map((review) => (
              <li key={review.id} className="space-y-1 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{review.businessName}</span>
                  <span className="flex items-center gap-2">
                    {review.status === 'hidden' && <StatusBadge label="Hidden" tone="amber" />}
                    <StarDisplay value={review.rating} />
                  </span>
                </div>
                <p className="text-xs text-slate-500">{review.bookingTitle}</p>
                {review.comment && <p className="whitespace-pre-line text-slate-700">{review.comment}</p>}
                {review.businessResponse && <p className="rounded-xl bg-slate-50 p-3 text-slate-700">Reply: {review.businessResponse}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}