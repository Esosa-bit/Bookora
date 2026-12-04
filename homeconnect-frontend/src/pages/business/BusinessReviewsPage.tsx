import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/client';
import { fetchBusinessReviews, reportReview, respondToReview } from '@/api/reviews';
import { Button } from '@/components/Button';
import { StarDisplay } from '@/components/StarRating';
import { StatusBadge } from '@/components/StatusBadge';
import { TextAreaField } from '@/components/TextAreaField';
import type { BusinessReview } from '@/types/trust';

function ReviewCard({ review }: { review: BusinessReview }) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<'reply' | 'report' | null>(null);
  const [text, setText] = useState('');

  const done = (message: string) => {
    toast.success(message);
    setMode(null);
    setText('');
    void queryClient.invalidateQueries({ queryKey: ['business', 'reviews'] });
  };
  const reply = useMutation({ mutationFn: () => respondToReview(review.id, text.trim()), onSuccess: () => done('Reply posted'), onError: (e) => toast.error(getErrorMessage(e)) });
  const report = useMutation({ mutationFn: () => reportReview(review.id, text.trim()), onSuccess: () => done('Reported to our team'), onError: (e) => toast.error(getErrorMessage(e)) });

  const minimum = mode === 'report' ? 5 : 1;
  const send = () => {
    if (text.trim().length < minimum) return void toast.error(mode === 'report' ? 'Say briefly why (at least 5 characters).' : 'Write a reply first.');
    (mode === 'reply' ? reply : report).mutate();
  };

  return (
    <li className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <StarDisplay value={review.rating} />
          <strong>{review.reviewerName}</strong>
        </span>
        <span className="flex items-center gap-2">
          {review.status === 'hidden' && <StatusBadge label="Hidden by moderators" tone="amber" />}
          {review.reportedByMe && <StatusBadge label="You reported this" tone="slate" />}
        </span>
      </div>
      <p className="text-xs text-slate-500">{review.bookingTitle}</p>
      {review.comment && <p className="whitespace-pre-line text-slate-700">{review.comment}</p>}

      {review.businessResponse ? (
        <p className="rounded-xl bg-slate-50 p-3 text-slate-700">Your reply: {review.businessResponse}</p>
      ) : (
        review.status === 'published' &&
        mode === null && (
          <div className="flex gap-4">
            <button className="font-medium text-brand-700 hover:underline" onClick={() => setMode('reply')}>
              Reply
            </button>
            {!review.reportedByMe && (
              <button className="font-medium text-red-600 hover:underline" onClick={() => setMode('report')}>
                Report this review
              </button>
            )}
          </div>
        )
      )}

      {mode && (
        <div className="space-y-2">
          <TextAreaField
            label={mode === 'reply' ? 'Your public reply (you can only reply once)' : 'Why should this review be removed?'}
            value={text}
            maxLength={mode === 'reply' ? 1000 : 500}
            onChange={(event) => setText(event.target.value)}
          />
          <div className="flex gap-2">
            <Button loading={reply.isPending || report.isPending} onClick={send}>
              {mode === 'reply' ? 'Post reply' : 'Send report'}
            </Button>
            <Button variant="secondary" onClick={() => setMode(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

export function BusinessReviewsPage() {
  const { data, isPending, isError, error } = useQuery({ queryKey: ['business', 'reviews'], queryFn: fetchBusinessReviews });

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">Reviews</h1>
      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      {data && data.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          No reviews yet. Customers can review you after they confirm a completed job.
        </p>
      )}
      <ul className="space-y-3">
        {data?.map((review) => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </ul>
    </section>
  );
}