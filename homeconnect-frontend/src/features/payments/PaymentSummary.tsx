import { Link } from 'react-router-dom';
import { formatNaira } from '@/lib/money';
import type { Booking } from '@/types/jobs';

export function PaymentSummary({ booking }: { booking: Booking }) {
  const remaining = Math.max(0, booking.agreedTotalKobo - booking.paidKobo);
  return (
    <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
      <h2 className="font-semibold text-brand-900">Payment</h2>
      <p>
        Customer has paid <strong>{formatNaira(booking.paidKobo)}</strong> of {formatNaira(booking.agreedTotalKobo)}
        {remaining > 0 ? ` (${formatNaira(remaining)} remaining).` : '. Fully paid.'}
      </p>
      {!booking.businessCanReceivePayments && (
        <p className="rounded-xl bg-amber-50 p-3 text-amber-900">
          The customer cannot pay online until you set up your payout account.{' '}
          <Link to="/business/payout" className="font-semibold underline">
            Set up payouts
          </Link>
        </p>
      )}
      <p className="text-xs text-slate-500">See your earnings, with the commission taken from each payment, on the Earnings page.</p>
    </div>
  );
}