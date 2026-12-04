import { useMutation, useQuery } from '@tanstack/react-query';
import { Loader2, Lock } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { fetchBookingPayments, startPayment } from '@/api/payments';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { StatusBadge } from '@/components/StatusBadge';
import { formatNaira, nairaToKobo } from '@/lib/money';
import { PAYMENT_KIND_LABELS, PAYMENT_STATUS_LABELS, paymentTone } from '@/lib/paymentLabels';
import { formatShortDate } from '@/lib/schedule';
import type { PaymentKind } from '@/types/payments';

export function PaymentPanel({ bookingId }: { bookingId: string }) {
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['bookings', 'customer', bookingId, 'payments'],
    queryFn: () => fetchBookingPayments(bookingId),
  });
  const [deposit, setDeposit] = useState('');

  const start = useMutation({
    mutationFn: (input: { kind: PaymentKind; amountKobo?: number }) => startPayment(bookingId, input),
    onSuccess: ({ authorizationUrl }) => {
      toast.info('Taking you to Paystack to complete your payment…');
      window.location.assign(authorizationUrl);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (isPending) return <Loader2 className="h-5 w-5 animate-spin text-brand-600" />;
  if (isError) return <p className="text-sm text-red-600">{getErrorMessage(error)}</p>;

  const { totalKobo, paidKobo, remainingKobo, options, blockedReason, payments } = data;
  const percent = totalKobo > 0 ? Math.min(100, Math.round((paidKobo / totalKobo) * 100)) : 0;
  const canPay = options.kinds.length > 0 && blockedReason === null;
  const payKind = options.kinds.includes('full') ? 'full' : 'balance';

  function payDeposit() {
    const range = options.deposit;
    const amountKobo = nairaToKobo(Number(deposit));
    if (!range || !Number.isFinite(amountKobo) || amountKobo < range.minKobo || amountKobo > range.maxKobo) {
      toast.error(`Enter a deposit between ${formatNaira(range?.minKobo ?? 0)} and ${formatNaira(range?.maxKobo ?? 0)}.`);
      return;
    }
    start.mutate({ kind: 'deposit', amountKobo });
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold text-brand-900">Payment</h2>

      <div>
        <div className="flex justify-between text-sm">
          <span className="text-slate-600">
            Paid {formatNaira(paidKobo)} of {formatNaira(totalKobo)}
          </span>
          <span className="font-medium text-slate-900">{percent}%</span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-emerald-500" style={{ width: `${percent}%` }} />
        </div>
      </div>

      {blockedReason && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{blockedReason}</p>}
      {!blockedReason && options.kinds.length === 0 && (
        <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">This booking is fully paid. Thank you!</p>
      )}

      {canPay && (
        <div className="space-y-4">
          <Button loading={start.isPending && start.variables?.kind === payKind} disabled={start.isPending} onClick={() => start.mutate({ kind: payKind })}>
            {payKind === 'full' ? `Pay in full: ${formatNaira(remainingKobo)}` : `Pay balance: ${formatNaira(remainingKobo)}`}
          </Button>

          {options.deposit && (
            <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto]">
              <FormField
                label={`Or pay a deposit first (${formatNaira(options.deposit.minKobo)} to ${formatNaira(options.deposit.maxKobo)})`}
                inputMode="numeric"
                placeholder={String(options.deposit.minKobo / 100)}
                value={deposit}
                onChange={(event) => setDeposit(event.target.value)}
              />
              <Button variant="secondary" loading={start.isPending && start.variables?.kind === 'deposit'} disabled={start.isPending} onClick={payDeposit}>
                Pay deposit
              </Button>
            </div>
          )}
        </div>
      )}

      <p className="flex items-start gap-1.5 text-xs text-slate-500">
        <Lock className="mt-0.5 h-3 w-3 shrink-0" />
        Payments are processed securely by Paystack. Bookora does not hold your money in escrow. The business is paid through Paystack's normal settlement.
      </p>

      {payments.length > 0 && (
        <ul className="divide-y divide-slate-100 border-t border-slate-100 pt-2 text-sm">
          {payments.map((payment) => (
            <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                {PAYMENT_KIND_LABELS[payment.kind]} · {formatNaira(payment.amountKobo)}
                <span className="ml-2 text-xs text-slate-500">{formatShortDate((payment.paidAt ?? payment.createdAt).slice(0, 10))}</span>
              </span>
              <span className="flex items-center gap-3">
                <StatusBadge label={PAYMENT_STATUS_LABELS[payment.status]} tone={paymentTone(payment.status)} />
                {payment.status === 'success' && (
                  <Link to={`/customer/payments/${payment.id}/receipt`} className="text-xs font-medium text-brand-700 hover:underline">
                    Receipt
                  </Link>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}