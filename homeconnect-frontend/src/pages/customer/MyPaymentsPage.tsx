import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchMyPayments } from '@/api/payments';
import { getErrorMessage } from '@/api/client';
import { StatusBadge } from '@/components/StatusBadge';
import { formatNaira } from '@/lib/money';
import { PAYMENT_KIND_LABELS, PAYMENT_STATUS_LABELS, paymentTone } from '@/lib/paymentLabels';
import { formatShortDate } from '@/lib/schedule';

export function MyPaymentsPage() {
  const { data, isPending, isError, error } = useQuery({ queryKey: ['customer', 'payments'], queryFn: fetchMyPayments });

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">Payments</h1>
      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      {data && data.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          No payments yet. You can pay from a booking once a quotation is accepted.
        </p>
      )}
      <ul className="space-y-3">
        {data?.map((payment) => (
          <li key={payment.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <Link to={`/customer/bookings/${payment.bookingId}`} className="font-semibold text-brand-900 hover:underline">
                  {payment.bookingTitle}
                </Link>
                <p className="text-xs text-slate-500">
                  {PAYMENT_KIND_LABELS[payment.kind]} · {formatShortDate((payment.paidAt ?? payment.createdAt).slice(0, 10))}
                </p>
              </div>
              <div className="text-right">
                <p className="font-bold text-slate-900">{formatNaira(payment.amountKobo)}</p>
                <StatusBadge label={PAYMENT_STATUS_LABELS[payment.status]} tone={paymentTone(payment.status)} />
              </div>
            </div>
            {payment.status === 'success' && (
              <Link to={`/customer/payments/${payment.id}/receipt`} className="mt-2 inline-block text-sm font-medium text-brand-700 hover:underline">
                View receipt
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}