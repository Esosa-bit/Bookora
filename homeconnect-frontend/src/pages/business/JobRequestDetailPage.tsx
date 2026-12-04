import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Siren } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/client';
import { declineJobRequest, fetchJobRequest, withdrawQuotation } from '@/api/jobs';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { MediaGallery } from '@/components/MediaGallery';
import { QuotationBreakdown } from '@/components/QuotationBreakdown';
import { StatusBadge } from '@/components/StatusBadge';
import { jobState } from '@/features/jobs/jobState';
import { QuotationForm } from '@/features/jobs/QuotationForm';
import { PREFERRED_TIME_LABELS, QUOTATION_STATUS_LABELS, quotationTone } from '@/lib/jobLabels';
import { formatNaira } from '@/lib/money';
import { formatShortDate } from '@/lib/schedule';
import { StartChatButton } from '@/features/messages/StartChatButton';

export function JobRequestDetailPage() {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['business', 'request', id],
    queryFn: () => fetchJobRequest(id),
    retry: false,
  });
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('');

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['business'] });
  const onError = (err: unknown) => toast.error(getErrorMessage(err));

  const decline = useMutation({
    mutationFn: () => declineJobRequest(id, reason),
    onSuccess: () => {
      toast.success('Request declined');
      setDeclining(false);
      void refresh();
    },
    onError,
  });

  const withdraw = useMutation({
    mutationFn: (quotationId: string) => withdrawQuotation(quotationId),
    onSuccess: () => {
      toast.success('Quotation withdrawn');
      void refresh();
    },
    onError,
  });

  if (isPending) return <Loader2 className="h-5 w-5 animate-spin text-brand-600" />;
  if (isError) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-red-600">{getErrorMessage(error)}</p>
        <Link to="/business/requests" className="text-sm font-medium text-brand-700 hover:underline">
          Back to job requests
        </Link>
      </div>
    );
  }

  const { request, media, quotation } = data;
  const state = jobState(request);
  const isOpen = request.requestStatus === 'open';
  const canQuote = isOpen && (quotation === null || quotation.status === 'submitted' || quotation.status === 'withdrawn');
  const budget =
    request.budgetMinKobo === null && request.budgetMaxKobo === null
      ? 'Not specified'
      : `${request.budgetMinKobo !== null ? formatNaira(request.budgetMinKobo) : '₦0'} – ${
          request.budgetMaxKobo !== null ? formatNaira(request.budgetMaxKobo) : 'no limit'
        }${request.budgetFlexible ? ' (flexible)' : ''}`;

  return (
    <section className="space-y-6">
      <Link to="/business/requests" className="text-sm font-medium text-brand-700 hover:underline">
        ← Job requests
      </Link>

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-brand-900">{request.title}</h1>
            <p className="text-sm text-slate-600">
              {request.serviceName} · from {request.customerFirstName}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {request.isEmergency && (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                <Siren className="h-3 w-3" /> Emergency
              </span>
            )}
            <StatusBadge label={state.label} tone={state.tone} />
          </div>
        </div>

        <p className="whitespace-pre-line text-slate-700">{request.description}</p>

        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase text-slate-500">Area</dt>
            <dd>
              {request.neighbourhood}, {request.lgaName}, {request.stateName}
              {request.streetAddress && (
                <>
                  <br />
                  {request.streetAddress}
                  {request.landmark ? `, near ${request.landmark}` : ''}
                </>
              )}
            </dd>
            {!request.streetAddress && <dd className="text-xs text-slate-500">The full address is shared once your quotation is accepted.</dd>}
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-slate-500">When</dt>
            <dd>
              {request.preferredDate ? formatShortDate(request.preferredDate) : 'Any day'} · {PREFERRED_TIME_LABELS[request.preferredTime]}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-slate-500">Customer's budget</dt>
            <dd>{budget}</dd>
          </div>
        </dl>

        <MediaGallery media={media} />
      </div>
      <div>
        <StartChatButton requestId={id} label="Message customer" />
      </div>

      {request.bookingId && (
        <Link
          to={`/business/bookings/${request.bookingId}`}
          className="inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          You won this job. Open the booking
        </Link>
      )}

      {quotation && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-brand-900">Your quotation</h2>
            <div className="flex items-center gap-2">
              {quotation.expired && <StatusBadge label="Expired" tone="amber" />}
              <StatusBadge label={QUOTATION_STATUS_LABELS[quotation.status]} tone={quotationTone(quotation.status)} />
            </div>
          </div>
          <QuotationBreakdown parts={quotation} />
          <p className="text-xs text-slate-600">
            {quotation.durationDays} day{quotation.durationDays === 1 ? '' : 's'} · starts {formatShortDate(quotation.proposedStartDate)} · valid until{' '}
            {formatShortDate(quotation.validUntil)}
          </p>
          {quotation.status === 'submitted' && isOpen && (
            <Button variant="secondary" loading={withdraw.isPending} onClick={() => withdraw.mutate(quotation.id)}>
              Withdraw quotation
            </Button>
          )}
        </div>
      )}

      {canQuote && <QuotationForm key={quotation?.updatedAt ?? 'new'} requestId={id} existing={quotation} />}

      {isOpen && request.myStatus === 'new' && !quotation && (
        <div className="border-t border-slate-200 pt-4">
          {declining ? (
            <div className="space-y-3">
              <FormField label="Reason (optional)" value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
              <div className="flex gap-2">
                <Button variant="secondary" loading={decline.isPending} onClick={() => decline.mutate()}>
                  Decline this request
                </Button>
                <button className="text-sm text-slate-500 hover:underline" onClick={() => setDeclining(false)}>
                  Back
                </button>
              </div>
            </div>
          ) : (
            <button className="text-sm font-medium text-red-600 hover:underline" onClick={() => setDeclining(true)}>
              Decline this request
            </button>
          )}
        </div>
      )}
    </section>
  );
}