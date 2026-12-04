import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { verifyPayment } from '@/api/payments';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { formatNaira } from '@/lib/money';

export function PaymentCallbackPage() {
  const [params] = useSearchParams();
  const reference = params.get('reference') ?? params.get('trxref');

  // useQuery (not an effect) so React StrictMode cannot fire the check twice.
  const { data, isPending, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['payment-verify', reference],
    queryFn: () => verifyPayment(reference ?? ''),
    enabled: Boolean(reference),
    retry: false,
    staleTime: Infinity,
  });

  return (
    <section className="mx-auto max-w-md px-4 py-16">
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        {!reference && <p className="text-sm text-red-600">This page was opened without a payment reference.</p>}

        {reference && isPending && (
          <>
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand-600" />
            <p className="text-slate-700">Confirming your payment with Paystack…</p>
          </>
        )}

        {reference && isError && (
          <>
            <XCircle className="mx-auto h-8 w-8 text-red-600" />
            <p className="text-sm text-red-700">{getErrorMessage(error)}</p>
            <Button loading={isFetching} onClick={() => void refetch()}>
              Check again
            </Button>
          </>
        )}

        {data?.status === 'success' && (
          <>
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <h1 className="text-xl font-bold text-brand-900">Payment received</h1>
            <p className="text-slate-700">
              {formatNaira(data.amountKobo)} for <strong>{data.bookingTitle}</strong>. A receipt has been emailed to you.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link to={`/customer/payments/${data.id}/receipt`} className="rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800">
                View receipt
              </Link>
              <Link to={`/customer/bookings/${data.bookingId}`} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                Back to booking
              </Link>
            </div>
          </>
        )}

        {data?.status === 'pending' && (
          <>
            <Loader2 className="mx-auto h-8 w-8 text-amber-500" />
            <p className="text-slate-700">Your payment is still being processed. This can take a moment.</p>
            <Button loading={isFetching} onClick={() => void refetch()}>
              Check again
            </Button>
          </>
        )}

        {(data?.status === 'failed' || data?.status === 'abandoned') && (
          <>
            <XCircle className="mx-auto h-10 w-10 text-red-600" />
            <h1 className="text-xl font-bold text-brand-900">Payment not completed</h1>
            <p className="text-slate-700">This payment was not completed. You can try again from your booking.</p>
            <p className="text-xs text-slate-500">
              If money left your account, please contact support and quote this reference: <strong>{data.reference}</strong>
            </p>
            <Link to={`/customer/bookings/${data.bookingId}`} className="inline-block rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800">
              Back to booking
            </Link>
          </>
        )}
      </div>
    </section>
  );
}