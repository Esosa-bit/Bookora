import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchAdminDisputes } from '@/api/disputes';
import { getErrorMessage } from '@/api/client';
import { StatusBadge } from '@/components/StatusBadge';
import { Pagination } from '@/features/admin/AdminList';
import { DISPUTE_CATEGORY_LABELS, DISPUTE_STATUS_LABELS, disputeTone } from '@/lib/trustLabels';

export function AdminDisputesPage() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data, isPending, isError, error } = useQuery({ queryKey: ['admin', 'disputes', status, page], queryFn: () => fetchAdminDisputes(status, page) });

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">Disputes</h1>
      <div className="flex flex-wrap gap-2">
        {[['', 'All'], ['open', 'Open'], ['under_review', 'Under review'], ['resolved', 'Resolved']].map(([value, label]) => (
          <button
            key={value}
            onClick={() => { setStatus(value ?? ''); setPage(1); }}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${status === value ? 'bg-brand-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      {data?.disputes.length === 0 && <p className="text-sm text-slate-600">No disputes.</p>}
      <ul className="space-y-3">
        {data?.disputes.map((dispute) => (
          <li key={dispute.id}>
            <Link to={`/admin/disputes/${dispute.id}`} className="block rounded-2xl border border-slate-200 bg-white p-4 hover:border-brand-500">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">{dispute.bookingTitle}</p>
                  <p className="text-xs text-slate-500">
                    {DISPUTE_CATEGORY_LABELS[dispute.category] ?? dispute.category} · {dispute.customerName} and {dispute.businessName}
                  </p>
                </div>
                <StatusBadge label={DISPUTE_STATUS_LABELS[dispute.status]} tone={disputeTone(dispute.status)} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {data && <Pagination meta={data.meta} onPage={setPage} />}
    </section>
  );
}