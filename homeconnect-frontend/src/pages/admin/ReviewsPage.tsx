import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { fetchAdminReviews, fetchReviewReports, hideReview, resolveReviewReport, restoreReview } from '@/api/adminTrust';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { StarDisplay } from '@/components/StarRating';
import { StatusBadge } from '@/components/StatusBadge';
import { Pagination } from '@/features/admin/AdminList';
import type { AdminReview } from '@/types/trust';

function ReviewRow({ review }: { review: AdminReview }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'reviews'] });
  const onError = (error: unknown) => toast.error(getErrorMessage(error));

  const reports = useQuery({ queryKey: ['admin', 'review-reports', review.id], queryFn: () => fetchReviewReports(review.id), enabled: open });
  const hide = useMutation({ mutationFn: () => hideReview(review.id, reason.trim()), onSuccess: () => { toast.success('Review hidden'); setReason(''); void refresh(); }, onError });
  const restore = useMutation({ mutationFn: () => restoreReview(review.id), onSuccess: () => { toast.success('Review restored'); void refresh(); }, onError });
  const decide = useMutation({
    mutationFn: (input: { id: string; decision: 'uphold' | 'dismiss' }) => resolveReviewReport(input.id, input.decision),
    onSuccess: () => { toast.success('Report decided'); void refresh(); void queryClient.invalidateQueries({ queryKey: ['admin', 'review-reports', review.id] }); },
    onError,
  });

  return (
    <li className={`space-y-2 rounded-2xl border bg-white p-4 text-sm ${review.openReports > 0 ? 'border-amber-300' : 'border-slate-200'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <StarDisplay value={review.rating} />
          <strong>{review.businessName}</strong>
          <span className="text-xs text-slate-500">reviewed by {review.customerName}</span>
        </span>
        <span className="flex items-center gap-2">
          {review.openReports > 0 && <StatusBadge label={`${review.openReports} open report${review.openReports === 1 ? '' : 's'}`} tone="amber" />}
          <StatusBadge label={review.status === 'hidden' ? 'Hidden' : 'Published'} tone={review.status === 'hidden' ? 'red' : 'green'} />
        </span>
      </div>
      <p className="text-xs text-slate-500">{review.bookingTitle}</p>
      {review.comment && <p className="whitespace-pre-line text-slate-700">{review.comment}</p>}
      {review.hiddenReason && <p className="text-xs text-red-700">Hidden because: {review.hiddenReason}</p>}

      <button className="text-xs font-medium text-brand-700 hover:underline" onClick={() => setOpen(!open)}>
        {open ? 'Hide details' : 'Show reports and actions'}
      </button>

      {open && (
        <div className="space-y-3 border-t border-slate-100 pt-3">
          {reports.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {reports.data?.length === 0 && <p className="text-xs text-slate-500">No reports.</p>}
          <ul className="space-y-2">
            {reports.data?.map((report) => (
              <li key={report.id} className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">{report.reporterName} · {report.status}</p>
                <p>{report.reason}</p>
                {report.status === 'open' && (
                  <div className="mt-2 flex gap-2">
                    <Button loading={decide.isPending} onClick={() => decide.mutate({ id: report.id, decision: 'uphold' })}>Uphold and hide</Button>
                    <Button variant="secondary" loading={decide.isPending} onClick={() => decide.mutate({ id: report.id, decision: 'dismiss' })}>Dismiss</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>

          {review.status === 'published' ? (
            <div className="grid items-end gap-2 sm:grid-cols-[1fr_auto]">
              <FormField label="Hide this review (reason is recorded)" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
              <Button loading={hide.isPending} onClick={() => (reason.trim().length < 5 ? toast.error('Give a reason (at least 5 characters).') : hide.mutate())}>Hide</Button>
            </div>
          ) : (
            <Button variant="secondary" loading={restore.isPending} onClick={() => restore.mutate()}>Restore review</Button>
          )}
        </div>
      )}
    </li>
  );
}

export function AdminReviewsPage() {
  const [filter, setFilter] = useState<'all' | 'reported' | 'hidden'>('reported');
  const [page, setPage] = useState(1);
  const { data, isPending, isError, error } = useQuery({ queryKey: ['admin', 'reviews', filter, page], queryFn: () => fetchAdminReviews(filter, page) });

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">Reviews</h1>
      <div className="flex gap-2">
        {([['reported', 'Reported'], ['hidden', 'Hidden'], ['all', 'All']] as const).map(([value, label]) => (
          <button
            key={value}
            onClick={() => { setFilter(value); setPage(1); }}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${filter === value ? 'bg-brand-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      {data?.reviews.length === 0 && <p className="text-sm text-slate-600">Nothing here.</p>}
      <ul className="space-y-3">{data?.reviews.map((review) => <ReviewRow key={review.id} review={review} />)}</ul>
      {data && <Pagination meta={data.meta} onPage={setPage} />}
    </section>
  );
}