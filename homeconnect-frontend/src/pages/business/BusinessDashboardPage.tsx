import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Clock3, Scissors, Wallet, ArrowRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchBookings } from '@/api/bookings';
import { fetchEarnings } from '@/api/businessPayments';
import { getErrorMessage } from '@/api/client';
import { formatNaira } from '@/lib/money';
import { BOOKING_STATUS_LABELS, bookingTone } from '@/lib/jobLabels';
import { StatusBadge } from '@/components/StatusBadge';
import { formatShortDate } from '@/lib/schedule';

function Metric({ title, value, note, icon: Icon }: { title: string; value: string | number; note: string; icon: typeof CalendarDays }) {
  return <article className="rounded-2xl border border-rose-100 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-medium text-slate-500">{title}</p><span className="rounded-xl bg-rose-50 p-2 text-brand-700"><Icon size={19}/></span></div><p className="mt-3 text-2xl font-bold text-slate-900">{value}</p><p className="mt-1 text-xs text-slate-500">{note}</p></article>;
}

export function BusinessDashboardPage() {
  const bookings = useQuery({ queryKey: ['bookings', 'business'], queryFn: () => fetchBookings('business') });
  const earnings = useQuery({ queryKey: ['business', 'earnings'], queryFn: fetchEarnings });
  const items = bookings.data ?? [];
  const upcoming = useMemo(() => items.filter((b) => !['cancelled', 'customer_confirmed'].includes(b.status)).sort((a,b) => (a.scheduledStart ?? '').localeCompare(b.scheduledStart ?? '')).slice(0,5), [items]);
  const active = items.filter((b) => !['cancelled', 'customer_confirmed'].includes(b.status)).length;
  const pending = items.filter((b) => ['quotation_accepted'].includes(b.status)).length;
  if (bookings.isPending && earnings.isPending) return <p className="text-sm text-slate-500">Loading your business overview…</p>;
  if (bookings.isError) return <p className="text-sm text-red-600">{getErrorMessage(bookings.error)}</p>;
  return <section className="space-y-7">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm font-semibold text-brand-700">YOUR STUDIO AT A GLANCE</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Business overview</h1><p className="mt-2 text-sm text-slate-600">Keep your appointments, services and earnings organised in one place.</p></div><Link to="/business/availability" className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"><CalendarDays size={17}/> Manage availability</Link></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric title="Active bookings" value={active} note="Appointments in progress or upcoming" icon={CalendarDays}/><Metric title="Needs your attention" value={pending} note="Requests awaiting a response" icon={Clock3}/><Metric title="Net earnings" value={earnings.data ? formatNaira(earnings.data.summary.netKobo) : '—'} note="After platform commission and refunds" icon={Wallet}/><Metric title="Services listed" value="Manage services" note="Keep your menu and prices up to date" icon={Scissors}/></div>
    {earnings.isError && <p className="text-sm text-amber-700">Earnings summary unavailable: {getErrorMessage(earnings.error)}</p>}
    <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]"><div className="rounded-2xl border border-rose-100 bg-white p-5 shadow-sm"><div className="mb-4 flex items-center justify-between"><div><h2 className="font-semibold text-slate-900">Upcoming appointments</h2><p className="text-xs text-slate-500">Your next customer bookings</p></div><Link to="/business/bookings" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700">View all <ArrowRight size={15}/></Link></div>{upcoming.length === 0 ? <div className="rounded-xl bg-rose-50/60 p-8 text-center"><CalendarDays className="mx-auto mb-2 text-brand-600"/><p className="font-medium text-slate-800">No upcoming appointments yet</p><p className="mt-1 text-sm text-slate-500">Your accepted customer bookings will appear here.</p></div> : <ul className="divide-y divide-slate-100">{upcoming.map((b) => <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-semibold text-slate-800">{b.title}</p><p className="mt-1 text-xs text-slate-500">{b.serviceName} · {b.customerName}</p><p className="mt-1 text-xs text-slate-500">{b.scheduledStart ? formatShortDate(b.scheduledStart) : 'Date to be confirmed'}</p></div><StatusBadge label={BOOKING_STATUS_LABELS[b.status]} tone={bookingTone(b.status)}/></li>)}</ul>}</div>
    <div className="space-y-4"><div className="rounded-2xl border border-rose-100 bg-gradient-to-br from-rose-50 to-white p-5"><Sparkles className="mb-3 text-brand-700"/><h2 className="font-semibold text-slate-900">Make your Bookora profile shine</h2><p className="mt-1 text-sm text-slate-600">Add fresh portfolio photos, update your service menu and keep your working hours accurate so customers know when they can book.</p><div className="mt-4 flex flex-wrap gap-2"><Link to="/business/profile" className="rounded-lg bg-brand-700 px-3 py-2 text-xs font-semibold text-white">Edit profile</Link><Link to="/business/services" className="rounded-lg border border-brand-200 bg-white px-3 py-2 text-xs font-semibold text-brand-800">Manage services</Link></div></div><div className="rounded-2xl border border-rose-100 bg-white p-5"><h2 className="font-semibold text-slate-900">Quick actions</h2><div className="mt-3 grid gap-2"><Link className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-700 hover:bg-rose-50" to="/business/requests">Review customer requests →</Link><Link className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-700 hover:bg-rose-50" to="/business/availability">Set working hours →</Link><Link className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-700 hover:bg-rose-50" to="/business/earnings">View earnings →</Link></div></div></div></div>
  </section>;
}
