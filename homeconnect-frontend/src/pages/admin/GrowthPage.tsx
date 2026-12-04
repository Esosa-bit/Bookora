import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { createFeatured, deleteFeatured, fetchFeatured, fetchPlansAdmin, fetchUsers, savePlan } from '@/api/admin';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { SelectField } from '@/components/SelectField';
import { StatusBadge } from '@/components/StatusBadge';
import { formatNaira } from '@/lib/money';
import { todayInLagos } from '@/lib/schedule';
import type { Plan } from '@/types/admin';

function PlanEditor({ plan }: { plan: Plan }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(plan.name);
  const [price, setPrice] = useState(String(plan.priceKobo / 100));
  const [slots, setSlots] = useState(String(plan.featuredSlots));
  const [active, setActive] = useState(plan.isActive);

  const save = useMutation({
    mutationFn: () => savePlan(plan.id, { name: name.trim(), priceKobo: Math.round(Number(price) * 100), featuredSlots: Number(slots), description: plan.description ?? '', isActive: active }),
    onSuccess: () => { toast.success('Plan saved'); void queryClient.invalidateQueries({ queryKey: ['admin', 'plans'] }); },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  function submit() {
    if (name.trim().length < 2) return void toast.error('Enter a plan name.');
    if (!Number.isFinite(Number(price)) || Number(price) < 0) return void toast.error('Enter a valid monthly price.');
    if (!Number.isInteger(Number(slots)) || Number(slots) < 0 || Number(slots) > 20) return void toast.error('Featured listings must be a whole number from 0 to 20.');
    save.mutate();
  }

  return (
    <li className="grid items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_140px_120px_auto_auto]">
      <FormField label={`Plan (${plan.code})`} value={name} onChange={(e) => setName(e.target.value)} />
      <FormField label="Monthly price (₦)" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} />
      <FormField label="Featured at once" inputMode="numeric" value={slots} onChange={(e) => setSlots(e.target.value)} />
      <label className="flex items-center gap-2 pb-3 text-sm"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Offered</label>
      <Button loading={save.isPending} onClick={submit}>Save</Button>
    </li>
  );
}

function FeaturedSection() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [businessId, setBusinessId] = useState('');
  const [startsOn, setStartsOn] = useState(todayInLagos());
  const [endsOn, setEndsOn] = useState('');
  const [note, setNote] = useState('');

  const results = useQuery({ queryKey: ['admin', 'business-picker', submitted], queryFn: () => fetchUsers('businesses', { q: submitted, page: 1 }), enabled: submitted.length > 1 });
  const featured = useQuery({ queryKey: ['admin', 'featured'], queryFn: fetchFeatured });

  const add = useMutation({
    mutationFn: () => createFeatured({ businessId, startsOn, endsOn, note: note || undefined }),
    onSuccess: () => { toast.success('Featured listing created'); setBusinessId(''); setEndsOn(''); setNote(''); void queryClient.invalidateQueries({ queryKey: ['admin', 'featured'] }); },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
  const remove = useMutation({
    mutationFn: deleteFeatured,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'featured'] }),
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-brand-900">Featured listings</h2>
        <p className="text-sm text-slate-600">Featured businesses appear in a labelled "Sponsored" slot, only on searches they match. They never change the normal ranking.</p>
      </div>

      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[220px] flex-1">
            <FormField label="Find a business" value={search} placeholder="Business name or email" onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Button variant="secondary" onClick={() => setSubmitted(search.trim())}>Search</Button>
        </div>
        {results.isFetching && <Loader2 className="h-4 w-4 animate-spin" />}
        {results.data && (
          <SelectField label="Business" value={businessId} onChange={(e) => setBusinessId(e.target.value)}>
            <option value="">{results.data.items.length === 0 ? 'No match' : 'Choose a business'}</option>
            {results.data.items.filter((item) => item.businessId).map((item) => (
              <option key={item.businessId as string} value={item.businessId as string}>{item.businessName} ({item.email})</option>
            ))}
          </SelectField>
        )}
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Starts" type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
          <FormField label="Ends" type="date" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} />
          <FormField label="Note (optional)" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
        </div>
        <Button loading={add.isPending} disabled={!businessId || !startsOn || !endsOn} onClick={() => add.mutate()}>Create featured listing</Button>
        <p className="text-xs text-slate-500">A business can only be featured as many times at once as its plan allows. Change its plan from the Businesses page.</p>
      </div>

      <ul className="space-y-2">
        {featured.data?.length === 0 && <li className="text-sm text-slate-500">No featured listings.</li>}
        {featured.data?.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm">
            <span>
              <strong>{item.businessName}</strong> · {item.startsOn} to {item.endsOn}
              {item.note && <span className="text-slate-500"> · {item.note}</span>}
            </span>
            <span className="flex items-center gap-3">
              <StatusBadge label={item.state} tone={item.state === 'active' ? 'green' : item.state === 'upcoming' ? 'blue' : 'slate'} />
              <button className="text-xs text-red-600 hover:underline" onClick={() => remove.mutate(item.id)}>Remove</button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AdminGrowthPage() {
  const plans = useQuery({ queryKey: ['admin', 'plans'], queryFn: fetchPlansAdmin });

  return (
    <section className="space-y-10">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-900">Plans and featured listings</h1>
          <p className="text-sm text-slate-600">
            Prices here are what businesses see. <strong>Online billing for plans is not built yet</strong>: assign a plan from the Businesses page after the business has paid you.
          </p>
        </div>
        {plans.isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
        <ul className="space-y-3">{plans.data?.map((plan) => <PlanEditor key={plan.id} plan={plan} />)}</ul>
        {plans.data && <p className="text-xs text-slate-500">Example: {plans.data.map((p) => `${p.name} ${formatNaira(p.priceKobo)}`).join(' · ')}</p>}
      </div>
      <FeaturedSection />
    </section>
  );
}