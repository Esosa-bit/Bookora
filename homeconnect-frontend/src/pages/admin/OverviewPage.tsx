import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchOverview, fetchReports } from '@/api/admin';
import { getErrorMessage } from '@/api/client';
import { BarChart } from '@/components/BarChart';
import { formatNaira } from '@/lib/money';

const METRICS = [
  { key: 'signups', label: 'Sign-ups' },
  { key: 'requests', label: 'Service requests' },
  { key: 'bookings', label: 'Bookings' },
  { key: 'paidKobo', label: 'Payments received' },
] as const;

function Tile({ label, value, to, urgent = false }: { label: string; value: string | number; to?: string; urgent?: boolean }) {
  const body = (
    <div className={`rounded-2xl border p-4 ${urgent ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
  return to ? <Link to={to} className="block hover:opacity-90">{body}</Link> : body;
}

export function AdminOverviewPage() {
  const [days, setDays] = useState(30);
  const [metric, setMetric] = useState<(typeof METRICS)[number]['key']>('requests');
  const overview = useQuery({ queryKey: ['admin', 'overview'], queryFn: fetchOverview });
  const reports = useQuery({ queryKey: ['admin', 'reports', days], queryFn: () => fetchReports(days) });

  if (overview.isPending) return <Loader2 className="h-5 w-5 animate-spin text-brand-600" />;
  if (overview.isError) return <p className="text-sm text-red-600">{getErrorMessage(overview.error)}</p>;
  const o = overview.data;

  const needsAttention = [
    { label: 'Verification requests', value: o.pendingVerifications, to: '/admin/verification' },
    { label: 'Open disputes', value: o.openDisputes, to: '/admin/disputes' },
    { label: 'Reported reviews', value: o.reportedReviews, to: '/admin/reviews' },
    { label: 'Open support tickets', value: o.openTickets, to: '/admin/support' },
    { label: 'Payments to review', value: o.paymentsNeedingReview, to: '/admin/payments' },
  ];

  return (
    <section className="space-y-8">
      <h1 className="text-2xl font-bold text-brand-900">Dashboard</h1>

      <div>
        <h2 className="mb-2 font-semibold text-slate-900">Needs attention</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {needsAttention.map((item) => (
            <Tile key={item.label} label={item.label} value={item.value} to={item.to} urgent={item.value > 0} />
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Customers" value={o.customers} to="/admin/customers" />
        <Tile label="Businesses" value={o.businesses} to="/admin/businesses" />
        <Tile label="Verified businesses" value={o.verifiedBusinesses} />
        <Tile label="Open requests" value={o.openRequests} />
        <Tile label="Active bookings" value={o.activeBookings} to="/admin/bookings" />
        <Tile label="Paid by customers (all time)" value={formatNaira(o.grossKobo)} to="/admin/payments" />
        <Tile label="Commission earned" value={formatNaira(o.commissionKobo)} />
        <Tile label="Average rating" value={o.averageRating === null ? 'No reviews' : o.averageRating.toFixed(2)} />
      </div>

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-slate-900">Activity over time</h2>
          <div className="flex gap-2">
            {[7, 30, 90].map((value) => (
              <button
                key={value}
                onClick={() => setDays(value)}
                className={`rounded-full px-3 py-1 text-xs font-medium ${days === value ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-700'}`}
              >
                {value} days
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {METRICS.map((item) => (
            <button
              key={item.key}
              onClick={() => setMetric(item.key)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${metric === item.key ? 'bg-brand-50 text-brand-800 ring-1 ring-brand-300' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        {reports.isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
        {reports.data && (
          <BarChart
            label={`${METRICS.find((m) => m.key === metric)?.label} over the last ${days} days`}
            data={reports.data.series.map((point) => ({ label: point.day, value: point[metric] }))}
            format={metric === 'paidKobo' ? formatNaira : String}
          />
        )}
      </div>

      {reports.data && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
            <h2 className="font-semibold text-slate-900">Most requested services ({days} days)</h2>
            {reports.data.topCategories.length === 0 && <p className="text-slate-500">No requests yet.</p>}
            <ul className="space-y-1.5">
              {reports.data.topCategories.map((row) => (
                <li key={row.name} className="flex items-center gap-2">
                  <span className="w-40 truncate text-slate-700">{row.name}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <span className="block h-full bg-brand-500" style={{ width: `${(row.requests / (reports.data.topCategories[0]?.requests || 1)) * 100}%` }} />
                  </span>
                  <span className="w-8 text-right text-slate-600">{row.requests}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
            <h2 className="font-semibold text-slate-900">Bookings by status</h2>
            <ul className="space-y-1">
              {reports.data.bookingsByStatus.map((row) => (
                <li key={row.status} className="flex justify-between">
                  <span className="capitalize text-slate-700">{row.status.replace(/_/g, ' ')}</span>
                  <span className="font-medium">{row.count}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}