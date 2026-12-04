import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { confirmCompletion, fetchBooking, type BookingRole } from '@/api/bookings';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { QuotationBreakdown } from '@/components/QuotationBreakdown';
import { StatusBadge } from '@/components/StatusBadge';
import { BookingTimeline } from '@/features/jobs/BookingTimeline';
import { BusinessStatusControls, CancelBooking } from '@/features/jobs/BookingActions';
import { BOOKING_STATUS_LABELS, bookingTone } from '@/lib/jobLabels';
import { formatShortDate } from '@/lib/schedule';
import type { BookingDetail } from '@/types/jobs';
import { PaymentPanel } from '@/features/payments/PaymentPanel';
import { PaymentSummary } from '@/features/payments/PaymentSummary';
import { formatNaira } from '@/lib/money';
import { StartChatButton } from '@/features/messages/StartChatButton';

export function BookingDetailPage({ role }: { role: BookingRole }) {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const queryKey = ['bookings', role, id];
  const { data, isPending, isError, error } = useQuery({ queryKey, queryFn: () => fetchBooking(role, id), retry: false });
  const [confirmingDone, setConfirmingDone] = useState(false);

  const onUpdated = (detail: BookingDetail) => {
    queryClient.setQueryData(queryKey, detail);
    void queryClient.invalidateQueries({ queryKey: ['bookings', role] });
  };

  const confirm = useMutation({
    mutationFn: () => confirmCompletion(id),
    onSuccess: (detail) => {
      toast.success('Thank you! The job is marked as complete.');
      setConfirmingDone(false);
      onUpdated(detail);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (isPending) return <Loader2 className="h-5 w-5 animate-spin text-brand-600" />;
  if (isError) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-red-600">{getErrorMessage(error)}</p>
        <Link to={`/${role}/bookings`} className="text-sm font-medium text-brand-700 hover:underline">
          Back to bookings
        </Link>
      </div>
    );
  }

  const { booking, history } = data;
  const snapshot = booking.quoteSnapshot;

  return (
    <section className="space-y-6">
      <Link to={`/${role}/bookings`} className="text-sm font-medium text-brand-700 hover:underline">
        ← Bookings
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-900">{booking.title}</h1>
          <p className="text-sm text-slate-600">
            {booking.serviceName} · {booking.categoryName}
          </p>
        </div>
        <StatusBadge label={BOOKING_STATUS_LABELS[booking.status]} tone={bookingTone(booking.status)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-brand-900">Agreed quotation</h2>
          <QuotationBreakdown parts={snapshot} />
          <p className="text-xs text-slate-600">
            {snapshot.durationDays} day{snapshot.durationDays === 1 ? '' : 's'}
            {booking.scheduledStart && ` · starts ${formatShortDate(booking.scheduledStart)}`}
          </p>
          {snapshot.notes && <p className="text-xs text-slate-600">Notes: {snapshot.notes}</p>}
          {snapshot.terms && <p className="text-xs text-slate-600">Terms: {snapshot.terms}</p>}
          <p className="text-xs text-slate-500">
                        This is the quotation exactly as it was when accepted. Later changes by the business do not affect it.
          </p>
        </div>
      {role === 'customer' ? <PaymentPanel bookingId={booking.id} /> : <PaymentSummary booking={booking} />}
            <div>
        {role === 'customer' ? (
          <StartChatButton businessId={booking.businessId} requestId={booking.requestId} label="Message the professional" />
        ) : (
          <StartChatButton requestId={booking.requestId} label="Message the customer" />
        )}
      </div>

      {booking.status === 'cancelled' && booking.paidKobo > 0 && (
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
          {formatNaira(booking.paidKobo)} was paid before this booking was cancelled. Refunds are never automatic. Our team reviews every case like this.
        </p>
      )}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
          <h2 className="font-semibold text-brand-900">Details</h2>
          {role === 'customer' ? (
            <p>
              <span className="text-slate-500">Professional:</span> {booking.businessName}
              <br />
              <span className="text-slate-500">Phone:</span> {booking.businessPhone}
            </p>
          ) : (
            <p>
              <span className="text-slate-500">Customer:</span> {booking.customerName}
              <br />
              <span className="text-slate-500">Phone:</span> {booking.customerPhone}
            </p>
          )}
          <p>
            <span className="text-slate-500">Job address:</span> {booking.streetAddress}
            {booking.landmark ? `, near ${booking.landmark}` : ''}
            <br />
            {booking.neighbourhood}, {booking.lgaName}, {booking.stateName}
          </p>
          {booking.assignedTo && (
            <p>
              <span className="text-slate-500">Assigned professional:</span> {booking.assignedTo}
            </p>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 font-semibold text-brand-900">Progress</h2>
        <BookingTimeline
          requestCreatedAt={booking.requestCreatedAt}
          quotationReceivedAt={booking.quotationReceivedAt}
          history={history}
          status={booking.status}
          cancelReason={booking.cancelReason}
        />
      </div>

      {role === 'business' && <BusinessStatusControls booking={booking} onUpdated={onUpdated} />}

      {role === 'customer' && booking.status === 'work_completed' && (
        <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <h2 className="font-semibold text-emerald-900">The professional says the work is complete</h2>
          <p className="text-sm text-emerald-900">Confirm only when you are satisfied. This closes the job.</p>
          {confirmingDone ? (
            <div className="flex gap-2">
              <Button loading={confirm.isPending} onClick={() => confirm.mutate()}>
                Yes, the work is done
              </Button>
              <Button variant="secondary" onClick={() => setConfirmingDone(false)}>
                Not yet
              </Button>
            </div>
          ) : (
            <Button onClick={() => setConfirmingDone(true)}>Confirm job completed</Button>
          )}
        </div>
      )}

      {booking.status === 'customer_confirmed' && (
        <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
          This job is complete. Reviews will be available soon.
        </p>
      )}
      {booking.paidKobo > 0 && booking.status !== 'cancelled' && booking.status !== 'customer_confirmed' && (
        <p className="text-xs text-slate-500">
          A payment of {formatNaira(booking.paidKobo)} has been made. If this booking is cancelled, the payment is reviewed by our team. It is not refunded automatically.
        </p>
      )}
      <CancelBooking role={role} booking={booking} onUpdated={onUpdated} />
    </section>
  );
}