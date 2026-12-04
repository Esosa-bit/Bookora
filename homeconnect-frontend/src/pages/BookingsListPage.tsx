import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchBookings, type BookingRole } from '@/api/bookings';
import { getErrorMessage } from '@/api/client';
import { StatusBadge } from '@/components/StatusBadge';
import { BOOKING_STATUS_LABELS, bookingTone } from '@/lib/jobLabels';
import { formatNaira } from '@/lib/money';
import { formatShortDate } from '@/lib/schedule';

export function BookingsListPage({ role }: { role: BookingRole }) {
  const { data, isPending, isError, error } = useQuery({ queryKey: ['bookings', role], queryFn: () => fetchBookings(role) });

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">My bookings</h1>

      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      {data && data.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          {role === 'customer' ? 'No bookings yet. Accept a quotation to create one.' : 'No bookings yet. They appear when a customer accepts your quotation.'}
        </p>
      )}

      <ul className="space-y-3">
        {data?.map((booking) => (
          <li key={booking.id}>
            <Link to={`/${role}/bookings/${booking.id}`} className="block rounded-2xl border border-slate-200 bg-white p-4 hover:border-brand-500">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">{booking.title}</p>
                  <p className="text-xs text-slate-500">
                    {booking.serviceName} · {role === 'customer' ? booking.businessName : booking.customerName}
                  </p>
                </div>
                <StatusBadge label={BOOKING_STATUS_LABELS[booking.status]} tone={bookingTone(booking.status)} />
              </div>
              <p className="mt-2 text-sm text-slate-700">
                {formatNaira(booking.agreedTotalKobo)}
                {booking.scheduledStart && ` · starts ${formatShortDate(booking.scheduledStart)}`}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}