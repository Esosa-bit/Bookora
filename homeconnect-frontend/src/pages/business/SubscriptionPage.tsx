import { useQuery } from '@tanstack/react-query';
import { Check, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '@/api/client';
import { fetchSubscription } from '@/api/support';
import { StatusBadge } from '@/components/StatusBadge';
import { formatNaira } from '@/lib/money';

export function SubscriptionPage() {
  const { data, isPending, isError, error } = useQuery({ queryKey: ['business', 'subscription'], queryFn: fetchSubscription });

  if (isPending) return <Loader2 className="h-5 w-5 animate-spin text-brand-600" />;
  if (isError) return <p className="text-sm text-red-600">{getErrorMessage(error)}</p>;
  const { plan, plans, featured } = data;

  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-brand-900">Subscription and promotions</h1>
        <p className="text-sm text-slate-600">
          Listing on Bookora is free. Paid plans let you be <strong>featured</strong> in a clearly labelled "Sponsored" spot on searches you match. Featuring never changes your normal ranking.
        </p>
      </div>

      <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Your plan</p>
        <p className="text-2xl font-bold text-slate-900">{plan?.name ?? 'Basic'}</p>
        <p className="text-sm text-slate-600">
          {plan && plan.featuredSlots > 0 ? `${plan.featuredSlots} featured listing${plan.featuredSlots === 1 ? '' : 's'} at a time.` : 'No featured listings.'}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((item) => (
          <div key={item.id} className={`space-y-2 rounded-2xl border p-5 ${item.id === plan?.id ? 'border-brand-500 bg-white ring-2 ring-brand-200' : 'border-slate-200 bg-white'}`}>
            <p className="font-semibold text-slate-900">{item.name}</p>
            <p className="text-2xl font-bold text-slate-900">{item.priceKobo === 0 ? 'Free' : `${formatNaira(item.priceKobo)}/month`}</p>
            <p className="flex items-start gap-1.5 text-sm text-slate-600"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {item.description}</p>
            {item.id !== plan?.id && item.priceKobo > 0 && (
              <Link to={`/business/help?subject=${encodeURIComponent(`Upgrade to the ${item.name} plan`)}`} className="inline-block text-sm font-medium text-brand-700 hover:underline">
                Ask to upgrade
              </Link>
            )}
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-500">Online payment for plans is not available yet. Ask us to upgrade, and our team will arrange payment and activate your plan.</p>

      <div className="space-y-2">
        <h2 className="font-semibold text-slate-900">Your featured listings</h2>
        {featured.length === 0 && <p className="text-sm text-slate-500">None yet. Featured listings are set up by our team once your plan includes them.</p>}
        <ul className="space-y-2">
          {featured.map((item) => (
            <li key={item.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 text-sm">
              <span>{item.startsOn} to {item.endsOn}</span>
              <StatusBadge label={item.state} tone={item.state === 'active' ? 'green' : item.state === 'upcoming' ? 'blue' : 'slate'} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}