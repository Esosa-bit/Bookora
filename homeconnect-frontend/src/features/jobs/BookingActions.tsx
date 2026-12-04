import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { cancelBooking, setBookingStatus, type BookingRole } from '@/api/bookings';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { TextAreaField } from '@/components/TextAreaField';
import { BUSINESS_NEXT, canCancelBooking } from '@/lib/bookingFlow';
import { BOOKING_STATUS_LABELS } from '@/lib/jobLabels';
import type { Booking, BookingDetail } from '@/types/jobs';

/** The business moves the job forward one step at a time. The server checks every move. */
export function BusinessStatusControls({ booking, onUpdated }: { booking: Booking; onUpdated: (detail: BookingDetail) => void }) {
  const [note, setNote] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const steps = BUSINESS_NEXT[booking.status];

  const mutation = useMutation({
    mutationFn: (step: string) => setBookingStatus(booking.id, { status: step, note, assignedTo }),
    onSuccess: (detail) => {
      toast.success('Status updated');
      setNote('');
      setAssignedTo('');
      onUpdated(detail);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  if (steps.length === 0) return null;

  function choose(step: string) {
    if (step === 'professional_assigned' && !assignedTo.trim()) {
      toast.error("Enter the professional's name first.");
      return;
    }
    mutation.mutate(step);
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold text-brand-900">Update progress</h2>
      {steps.includes('professional_assigned') && (
        <FormField
          label="Professional's name (only needed to assign someone)"
          value={assignedTo}
          maxLength={100}
          onChange={(event) => setAssignedTo(event.target.value)}
        />
      )}
      <TextAreaField label="Note for the customer (optional)" value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} />
      <div className="flex flex-wrap gap-2">
        {steps.map((step) => (
          <Button
            key={step}
            variant={step === 'professional_assigned' ? 'secondary' : 'primary'}
            loading={mutation.isPending && mutation.variables === step}
            disabled={mutation.isPending}
            onClick={() => choose(step)}
          >
            Mark: {BOOKING_STATUS_LABELS[step]}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** Either side can cancel until the professional is on the way. A reason is required. */
export function CancelBooking({
  role,
  booking,
  onUpdated,
}: {
  role: BookingRole;
  booking: Booking;
  onUpdated: (detail: BookingDetail) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');

  const mutation = useMutation({
    mutationFn: () => cancelBooking(role, booking.id, reason.trim()),
    onSuccess: (detail) => {
      toast.success('Booking cancelled');
      onUpdated(detail);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  if (!canCancelBooking(booking.status)) {
    if (booking.status === 'cancelled' || booking.status === 'customer_confirmed') return null;
    return (
      <p className="text-xs text-slate-500">
        This booking can no longer be cancelled here. If something went wrong, a dispute option is coming soon.
      </p>
    );
  }

  if (!open) {
    return (
      <button className="text-sm font-medium text-red-600 hover:underline" onClick={() => setOpen(true)}>
        Cancel this booking
      </button>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4">
      <TextAreaField label="Why are you cancelling?" value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
      <div className="flex gap-2">
        <Button
          loading={mutation.isPending}
          onClick={() => {
            if (reason.trim().length < 5) {
              toast.error('Please give a short reason (at least 5 characters).');
              return;
            }
            mutation.mutate();
          }}
        >
          Confirm cancellation
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)}>
          Keep booking
        </Button>
      </div>
    </div>
  );
}