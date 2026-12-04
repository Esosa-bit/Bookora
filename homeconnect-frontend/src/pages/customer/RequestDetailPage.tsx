
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Siren } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';

import { getErrorMessage } from '@/api/client';
import {
  acceptQuotation,
  cancelRequest,
  deleteRequestMedia,
  fetchMyRequest,
  rejectQuotation,
} from '@/api/requests';

import { Button } from '@/components/Button';
import { MediaGallery } from '@/components/MediaGallery';
import { StatusBadge } from '@/components/StatusBadge';

import { QuotationComparison } from '@/features/jobs/QuotationComparison';
import { StartChatButton } from '@/features/messages/StartChatButton';

import {
  PREFERRED_TIME_LABELS,
  REQUEST_STATUS_LABELS,
  requestTone,
} from '@/lib/jobLabels';

import { formatNaira } from '@/lib/money';
import { formatShortDate } from '@/lib/schedule';

import type { QuotationWithBusiness } from '@/types/jobs';

// =====================================================
// HELPER FUNCTIONS
// =====================================================

function budgetText(
  min: number | null,
  max: number | null,
  flexible: boolean,
): string {
  if (min === null && max === null) {
    return 'Not specified';
  }

  const range =
    min !== null && max !== null
      ? `${formatNaira(min)} – ${formatNaira(max)}`
      : max !== null
        ? `Up to ${formatNaira(max)}`
        : `From ${formatNaira(min ?? 0)}`;

  return flexible ? `${range} (flexible)` : range;
}

// =====================================================
// REQUEST DETAIL PAGE
// =====================================================

export function RequestDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const queryKey = ['customer', 'request', id];

  const {
    data,
    isPending,
    isError,
    error,
  } = useQuery({
    queryKey,
    queryFn: () => fetchMyRequest(id),
    retry: false,
  });

  const [confirmingCancel, setConfirmingCancel] = useState(false);

  // Refresh customer-related queries.
  const refresh = () =>
    queryClient.invalidateQueries({
      queryKey: ['customer'],
    });

  // =====================================================
  // ACCEPT QUOTATION
  // =====================================================

  const accept = useMutation({
    mutationFn: (quotation: QuotationWithBusiness) =>
      acceptQuotation(quotation.id),

    onSuccess: ({ bookingId }) => {
      toast.success('Booked! The professional has been told.');

      void refresh();

      navigate(`/customer/bookings/${bookingId}`);
    },

    onError: (err) => {
      toast.error(getErrorMessage(err));

      // The quotation may have expired or changed.
      void refresh();
    },
  });

  // =====================================================
  // REJECT QUOTATION
  // =====================================================

  const reject = useMutation({
    mutationFn: (quotation: QuotationWithBusiness) =>
      rejectQuotation(quotation.id),

    onSuccess: () => {
      toast.success('Quotation rejected');

      void refresh();
    },

    onError: (err) => {
      toast.error(getErrorMessage(err));
    },
  });

  // =====================================================
  // CANCEL REQUEST
  // =====================================================

  const cancel = useMutation({
    mutationFn: () => cancelRequest(id),

    onSuccess: () => {
      toast.success('Request cancelled');

      setConfirmingCancel(false);

      void refresh();
    },

    onError: (err) => {
      toast.error(getErrorMessage(err));
    },
  });

  // =====================================================
  // DELETE REQUEST MEDIA
  // =====================================================

  const removeMedia = useMutation({
    mutationFn: (mediaId: string) =>
      deleteRequestMedia(id, mediaId),

    onSuccess: () => {
      void refresh();
    },

    onError: (err) => {
      toast.error(getErrorMessage(err));
    },
  });

  // =====================================================
  // LOADING STATE
  // =====================================================

  if (isPending) {
    return (
      <Loader2 className="h-5 w-5 animate-spin text-brand-600" />
    );
  }

  // =====================================================
  // ERROR STATE
  // =====================================================

  if (isError) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-red-600">
          {getErrorMessage(error)}
        </p>

        <Link
          to="/customer/requests"
          className="text-sm font-medium text-brand-700 hover:underline"
        >
          Back to my requests
        </Link>
      </div>
    );
  }

  // =====================================================
  // REQUEST DATA
  // =====================================================

  const { request, media, quotations } = data;

  const busyId = accept.isPending
    ? (accept.variables?.id ?? null)
    : reject.isPending
      ? (reject.variables?.id ?? null)
      : null;

  // =====================================================
  // PAGE CONTENT
  // =====================================================

  return (
    <section className="space-y-6">

      {/* Back Navigation */}
      <Link
        to="/customer/requests"
        className="text-sm font-medium text-brand-700 hover:underline"
      >
        ← My requests
      </Link>

      {/* Request Information */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">

        {/* Request Title and Status */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-brand-900">
              {request.title}
            </h1>

            <p className="text-sm text-slate-600">
              {request.serviceName} · {request.categoryName}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {request.isEmergency && (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                <Siren className="h-3 w-3" />
                Emergency
              </span>
            )}

            <StatusBadge
              label={REQUEST_STATUS_LABELS[request.status]}
              tone={requestTone(request.status)}
            />
          </div>
        </div>

        {/* Request Description */}
        <p className="whitespace-pre-line text-slate-700">
          {request.description}
        </p>

        {/* Request Details */}
        <dl className="grid gap-3 text-sm sm:grid-cols-2">

          {/* Location */}
          <div>
            <dt className="text-xs font-semibold uppercase text-slate-500">
              Location
            </dt>

            <dd>
              {request.streetAddress}
              {request.landmark ? `, near ${request.landmark}` : ''}
              <br />
              {request.neighbourhood}, {request.lgaName},{' '}
              {request.stateName}
            </dd>
          </div>

          {/* Preferred Date and Time */}
          <div>
            <dt className="text-xs font-semibold uppercase text-slate-500">
              When
            </dt>

            <dd>
              {request.preferredDate
                ? formatShortDate(request.preferredDate)
                : 'Any day'}
              {' · '}
              {PREFERRED_TIME_LABELS[request.preferredTime]}
            </dd>
          </div>

          {/* Budget */}
          <div>
            <dt className="text-xs font-semibold uppercase text-slate-500">
              Budget
            </dt>

            <dd>
              {budgetText(
                request.budgetMinKobo,
                request.budgetMaxKobo,
                request.budgetFlexible,
              )}
            </dd>
          </div>
        </dl>

        {/* Uploaded Media */}
        <MediaGallery
          media={media}
          {...(request.status === 'open'
            ? {
                onDelete: (mediaId: string) =>
                  removeMedia.mutate(mediaId),
              }
            : {})}
        />
      </div>

      {/* View Booking */}
      {request.status === 'booked' && request.bookingId && (
        <Link
          to={`/customer/bookings/${request.bookingId}`}
          className="inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          View your booking
        </Link>
      )}

      {/* Quotations Section */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-brand-900">
          Quotations
        </h2>

        {/* No Professionals Available */}
        {request.recipientCount === 0 &&
          request.status === 'open' && (
            <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
              No professionals currently offer this service in your
              area, so nobody received your request. You can{' '}
              <Link
                to="/find"
                className="font-semibold underline"
              >
                search for professionals
              </Link>{' '}
              or try again with a different service or address.
            </p>
          )}

        {/* Waiting for Quotations */}
        {request.recipientCount > 0 &&
          quotations.length === 0 &&
          request.status === 'open' && (
            <p className="rounded-xl bg-brand-50 p-4 text-sm text-brand-900">
              Your request was sent to {request.recipientCount}{' '}
              professional{request.recipientCount === 1 ? '' : 's'}.
              Quotations will appear here when they respond. Check
              back soon.
            </p>
          )}

        {/* Quotation Comparison */}
        {quotations.length > 0 && (
          <QuotationComparison
            quotations={quotations}
            canDecide={request.status === 'open'}
            busyId={busyId}
            onAccept={(quotation) => accept.mutate(quotation)}
            onReject={(quotation) => reject.mutate(quotation)}
            renderAsk={(quotation) => (
              <StartChatButton
                businessId={quotation.businessId}
                requestId={quotation.requestId}
                label="Ask a question"
              />
            )}
          />
        )}

        <p className="text-xs text-slate-500">
          Quotations are the businesses' own prices for your job. Use "Ask a question" to clear anything up before you decide.
        </p>
      </div>

      {/* Cancel Request Section */}
      {request.status === 'open' && (
        <div className="border-t border-slate-200 pt-4">

          {confirmingCancel ? (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span>
                Cancel this request? Pending quotations will be closed.
              </span>

              <Button
                variant="secondary"
                loading={cancel.isPending}
                onClick={() => cancel.mutate()}
              >
                Yes, cancel request
              </Button>

              <button
                className="text-slate-500 hover:underline"
                onClick={() => setConfirmingCancel(false)}
              >
                Keep it
              </button>
            </div>
          ) : (
            <button
              className="text-sm font-medium text-red-600 hover:underline"
              onClick={() => setConfirmingCancel(true)}
            >
              Cancel this request
            </button>
          )}

        </div>
      )}

    </section>
  );
}
