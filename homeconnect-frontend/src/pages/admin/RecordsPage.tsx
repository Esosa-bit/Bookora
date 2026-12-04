import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { fetchBookings, fetchQuotations } from '@/api/admin';
import { getErrorMessage } from '@/api/client';
import { StatusBadge } from '@/components/StatusBadge';
import { FilterBar, Pagination, useListState } from '@/features/admin/AdminList';
import { BOOKING_STATUS_LABELS } from '@/lib/jobLabels';
import { formatNaira } from '@/lib/money';
import type { BookingStatus } from '@/types/jobs';

const BOOKING_STATUSES = Object.entries(BOOKING_STATUS_LABELS).map(([value, label]) => ({ value, label }));
const QUOTATION_STATUSES = ['submitted', 'accepted', 'rejected', 'withdrawn'].map((value) => ({ value, label: value }));

export function AdminRecordsPage({ kind }: { kind: 'bookings' | 'quotations' }) {
  const list = useListState();
  const params = { q: list.q, status: list.status, page: list.page };
  const bookings = useQuery({ queryKey: ['admin', 'bookings', params], queryFn: () => fetchBookings(params), enabled: kind === 'bookings' });
  const quotations = useQuery({ queryKey: ['admin', 'quotations', params], queryFn: () => fetchQuotations(params), enabled: kind === 'quotations' });
  const active = kind === 'bookings' ? bookings : quotations;

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">{kind === 'bookings' ? 'Bookings' : 'Quotations'}</h1>
      <FilterBar
        key={`${list.q}|${list.status}`}
        q={list.q}
        status={list.status}
        placeholder="Search title, customer or business"
        statuses={kind === 'bookings' ? BOOKING_STATUSES : QUOTATION_STATUSES}
        onApply={list.apply}
      />
      {active.isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {active.isError && <p className="text-sm text-red-600">{getErrorMessage(active.error)}</p>}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
            {kind === 'bookings' ? (
              <tr><th className="p-3">Job</th><th className="p-3">Customer</th><th className="p-3">Business</th><th className="p-3">Status</th><th className="p-3 text-right">Total</th><th className="p-3 text-right">Paid</th><th className="p-3">Created</th></tr>
            ) : (
              <tr><th className="p-3">Request</th><th className="p-3">Business</th><th className="p-3">Status</th><th className="p-3 text-right">Total</th><th className="p-3">Valid until</th><th className="p-3">Created</th></tr>
            )}
          </thead>
          <tbody className="divide-y divide-slate-100">
            {kind === 'bookings'
              ? bookings.data?.items.map((row) => (
                  <tr key={row.id}>
                    <td className="p-3 font-medium text-slate-900">{row.title}</td>
                    <td className="p-3">{row.customerName}</td>
                    <td className="p-3">{row.businessName}</td>
                    <td className="p-3"><StatusBadge label={BOOKING_STATUS_LABELS[row.status as BookingStatus] ?? row.status} tone="blue" /></td>
                    <td className="p-3 text-right">{formatNaira(row.agreedTotalKobo)}</td>
                    <td className="p-3 text-right">{formatNaira(row.paidKobo)}</td>
                    <td className="whitespace-nowrap p-3">{new Date(row.createdAt).toLocaleDateString('en-NG')}</td>
                  </tr>
                ))
              : quotations.data?.items.map((row) => (
                  <tr key={row.id}>
                    <td className="p-3 font-medium text-slate-900">{row.requestTitle}</td>
                    <td className="p-3">{row.businessName}</td>
                    <td className="p-3"><StatusBadge label={row.status} tone={row.status === 'accepted' ? 'green' : row.status === 'submitted' ? 'blue' : 'slate'} /></td>
                    <td className="p-3 text-right">{formatNaira(row.totalKobo)}</td>
                    <td className="whitespace-nowrap p-3">{row.validUntil}</td>
                    <td className="whitespace-nowrap p-3">{new Date(row.createdAt).toLocaleDateString('en-NG')}</td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {active.data && <Pagination meta={active.data.meta} onPage={(page) => list.apply({ page })} />}
    </section>
  );
}