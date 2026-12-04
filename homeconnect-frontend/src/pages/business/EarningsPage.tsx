import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchEarnings } from '@/api/businessPayments';
import { getErrorMessage } from '@/api/client';
import { formatNaira } from '@/lib/money';
import { bpsToPercent, PAYMENT_KIND_LABELS } from '@/lib/paymentLabels';

function Tile({ label, value, hint, strong = false }: { label: string; value: string; hint?: string; strong?: boolean }) {
  return (
    <div className={`rounded-2xl border p-4 ${strong ? 'border-brand-200 bg-brand-50' : 'border-slate-200 bg-white'}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-bold text-slate-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function EarningsPage() {
  const { data, isPending, isError, error } = useQuery({ queryKey: ['business', 'earnings'], queryFn: fetchEarnings });

  if (isPending) return <Loader2 className="h-5 w-5 animate-spin text-brand-600" />;
  if (isError) return <p className="text-sm text-red-600">{getErrorMessage(error)}</p>;

  const { summary, payments, currentRateBps, payoutReady } = data;

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">Earnings and payments</h1>

      {!payoutReady && (
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
          Customers cannot pay you online until you add a payout account.{' '}
          <Link to="/business/payout" className="font-semibold underline">
            Set up payouts
          </Link>
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Tile label="Paid by customers" value={formatNaira(summary.totalPaidKobo)} hint={`${summary.successfulPayments} payment${summary.successfulPayments === 1 ? '' : 's'}`} />
        <Tile label="Platform commission" value={formatNaira(summary.commissionKobo)} hint={`Current rate ${bpsToPercent(currentRateBps)}. Each payment keeps the rate it was made at.`} />
        <Tile label="Your share" value={formatNaira(summary.businessShareKobo)} hint="Before Paystack's own processing fees" />
        <Tile label="Refunded" value={formatNaira(summary.refundedKobo)} />
        <Tile label="Net earnings" value={formatNaira(summary.netKobo)} strong />
        <Tile label="Awaiting customer payment" value={formatNaira(summary.awaitingKobo)} hint="Still unpaid on your active bookings" />
      </div>

      <p className="text-xs text-slate-500">
        Your share is paid to your bank by Paystack on its normal settlement schedule. Bookora does not hold your money. Check your bank or
        Paystack for exact payout dates.
      </p>

      {payments.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">No payments yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Job</th>
                <th className="p-3">Type</th>
                <th className="p-3 text-right">Paid</th>
                <th className="p-3 text-right">Commission</th>
                <th className="p-3 text-right">Your share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td className="whitespace-nowrap p-3">{payment.paidAt ? new Date(payment.paidAt).toLocaleDateString('en-NG') : ''}</td>
                  <td className="p-3">
                    <Link to={`/business/bookings/${payment.bookingId}`} className="font-medium text-brand-700 hover:underline">
                      {payment.bookingTitle}
                    </Link>
                    <p className="text-xs text-slate-500">{payment.customerName}</p>
                  </td>
                  <td className="p-3">{PAYMENT_KIND_LABELS[payment.kind]}</td>
                  <td className="p-3 text-right">{formatNaira(payment.amountKobo)}</td>
                  <td className="p-3 text-right text-slate-600">
                    {formatNaira(payment.commissionKobo)} <span className="text-xs">({bpsToPercent(payment.commissionBps)})</span>
                  </td>
                  <td className="p-3 text-right font-semibold">{formatNaira(payment.businessAmountKobo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}