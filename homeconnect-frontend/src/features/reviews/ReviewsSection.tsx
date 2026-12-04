import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { fetchPublicReviews } from '@/api/reviews';
import { Button } from '@/components/Button';
import { StarDisplay } from '@/components/StarRating';
import { percentOf } from '@/lib/trustLabels';

export function ReviewsSection({ businessId }: { businessId: string }) {
  const [page, setPage] = useState(1);
  const { data, isPending, isError } = useQuery({
    queryKey: ['public-reviews', businessId, page],
    queryFn: () => fetchPublicReviews(businessId, page),
    retry: false,
  });

  if (isPending) return <Loader2 className="h-5 w-5 animate-spin text-brand-600" />;
  if (isError) return null;

  const { summary, reviews, meta } = data;

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
      <h2 className="font-semibold text-slate-900">Customer reviews</h2>

      {summary.count === 0 ? (
        <p className="text-slate-600">No reviews yet. Reviews appear after a customer confirms a completed job.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-6">
          <div className="text-center">
            <p className="text-4xl font-bold text-slate-900">{summary.average?.toFixed(1)}</p>
            {summary.average !== null && <StarDisplay value={summary.average} />}
            <p className="mt-1 text-xs text-slate-500">
              {summary.count} review{summary.count === 1 ? '' : 's'}
            </p>
          </div>
          <ul className="min-w-[200px] flex-1 space-y-1" aria-label="Rating breakdown">
            {[5, 4, 3, 2, 1].map((stars) => {
              const count = summary.distribution[stars - 1] ?? 0;
              return (
                <li key={stars} className="flex items-center gap-2 text-xs">
                  <span className="w-10 text-slate-600">{stars} star</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <span className="block h-full bg-amber-400" style={{ width: `${percentOf(count, summary.count)}%` }} />
                  </span>
                  <span className="w-6 text-right text-slate-600">{count}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <ul className="divide-y divide-slate-100">
        {reviews.map((review) => (
          <li key={review.id} className="space-y-1 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <StarDisplay value={review.rating} />
              <span className="font-medium text-slate-900">{review.reviewerName}</span>
              <span className="text-xs text-slate-500">
                {review.serviceName} · {new Date(review.createdAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}
              </span>
            </div>
            {review.comment && <p className="whitespace-pre-line text-slate-700">{review.comment}</p>}
            {review.businessResponse && (
              <div className="ml-4 rounded-xl bg-slate-50 p-3">
                <p className="text-xs font-semibold text-slate-700">Reply from the business</p>
                <p className="whitespace-pre-line text-slate-700">{review.businessResponse}</p>
              </div>
            )}
          </li>
        ))}
      </ul>

      {meta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span className="text-xs text-slate-600">
            Page {meta.page} of {meta.totalPages}
          </span>
          <Button variant="secondary" disabled={page >= meta.totalPages} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}