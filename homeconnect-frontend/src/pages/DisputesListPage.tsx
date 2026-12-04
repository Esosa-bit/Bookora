import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '@/api/client';
import { fetchMyDisputes } from '@/api/disputes';
import { StatusBadge } from '@/components/StatusBadge';
import { DISPUTE_CATEGORY_LABELS, DISPUTE_STATUS_LABELS, disputeTone } from '@/lib/trustLabels';

export function DisputesListPage({ role }: { role: 'customer' | 'business' }) {
  const { data, isPending, isError, error } = useQuery({ queryKey: ['disputes', role], queryFn: fetchMyDisputes });

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">Disputes</h1>
      <p className="text-sm text-slate-600">To report a problem with a job, open the booking and choose "Report a problem".</p>
      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      {data && data.length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">No disputes.</p>}
      <ul className="space-y-3">
        {data?.map((dispute) => (
          <li key={dispute.id}>
            <Link to={`/${role}/disputes/${dispute.id}`} className="block rounded-2xl border border-slate-200 bg-white p-4 hover:border-brand-500">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">{dispute.bookingTitle}</p>
                  <p className="text-xs text-slate-500">{DISPUTE_CATEGORY_LABELS[dispute.category] ?? dispute.category}</p>
                </div>
                <StatusBadge label={DISPUTE_STATUS_LABELS[dispute.status]} tone={disputeTone(dispute.status)} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}