import { useQuery } from '@tanstack/react-query';
import { Loader2, Printer } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { fetchReceipt } from '@/api/payments';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { formatNaira } from '@/lib/money';
import { PAYMENT_KIND_LABELS } from '@/lib/paymentLabels';

export function ReceiptPage() {
  const { id = '' } = useParams();
  const { data, isPending, isError, error } = useQuery({ queryKey: ['receipt', id], queryFn: () => fetchReceipt(id), retry: false });

  if (isPending) return <Loader2 className="h-5 w-5 animate-spin text-brand-600" />;
  if (isError) return <p className="text-sm text-red-600">{getErrorMessage(error)}</p>;

  const rows: [string, string][] = [
    ['Receipt for', data.bookingTitle],
    ['Service', data.serviceName],
    ['Professional', data.businessName],
    ['Payment type', PAYMENT_KIND_LABELS[data.kind]],
    ['Payment method', data.channel ?? 'Paystack'],
    ['Paid on', new Date(data.paidAt).toLocaleString('en-NG', { dateStyle: 'long', timeStyle: 'short' })],
    ['Reference', data.reference],
    ['Paid by', `${data.customerName} (${data.customerEmail})`],
  ];

  return (
    <section className="mx-auto max-w-lg space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <Link to="/customer/payments" className="text-sm font-medium text-brand-700 hover:underline">
          ← Payments
        </Link>
        <Button variant="secondary" onClick={() => window.print()}>
          <Printer className="h-4 w-4" /> Print
        </Button>
      </div>

      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-8 print:border-0 print:p-0">
        <div className="flex items-start justify-between">
          <h1 className="text-xl font-bold text-brand-900">Bookora</h1>
          <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">Payment receipt</p>
        </div>

        <p className="text-3xl font-bold text-slate-900">{formatNaira(data.amountKobo)}</p>

        <dl className="space-y-2 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4">
              <dt className="text-slate-500">{label}</dt>
              <dd className="text-right font-medium text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="border-t border-slate-200 pt-3 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-500">Job total</span>
            <span className="font-medium">{formatNaira(data.agreedTotalKobo)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Paid to date</span>
            <span className="font-medium">{formatNaira(data.paidToDateKobo)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Balance remaining</span>
            <span className="font-medium">{formatNaira(Math.max(0, data.agreedTotalKobo - data.paidToDateKobo))}</span>
          </div>
        </div>

        <p className="text-xs text-slate-500">Payment processed securely by Paystack.</p>
      </div>
    </section>
  );
}