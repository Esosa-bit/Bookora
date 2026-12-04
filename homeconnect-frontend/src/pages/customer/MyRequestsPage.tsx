import { useQuery } from '@tanstack/react-query';
import { Loader2, Plus, Siren } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchMyRequests } from '@/api/requests';
import { getErrorMessage } from '@/api/client';
import { StatusBadge } from '@/components/StatusBadge';
import { REQUEST_STATUS_LABELS, requestTone } from '@/lib/jobLabels';

export function MyRequestsPage() {
  const { data, isPending, isError, error } = useQuery({ queryKey: ['customer', 'requests'], queryFn: fetchMyRequests });

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-brand-900">My requests</h1>
        <Link
          to="/customer/requests/new"
          className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
        >
          <Plus className="h-4 w-4" /> New request
        </Link>
      </div>

      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      {data && data.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          You have not requested a service yet.
        </p>
      )}

      <ul className="space-y-3">
        {data?.map((item) => (
          <li key={item.id}>
            <Link to={`/customer/requests/${item.id}`} className="block rounded-2xl border border-slate-200 bg-white p-4 hover:border-brand-500">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-500">
                    {item.serviceName} · {item.neighbourhood}, {item.lgaName}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {item.isEmergency && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                      <Siren className="h-3 w-3" /> Emergency
                    </span>
                  )}
                  <StatusBadge label={REQUEST_STATUS_LABELS[item.status]} tone={requestTone(item.status)} />
                </div>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                {item.status === 'open'
                  ? item.quotationCount > 0
                    ? `${item.quotationCount} quotation${item.quotationCount === 1 ? '' : 's'} received`
                    : `Waiting for quotations (sent to ${item.recipientCount})`
                  : item.status === 'booked'
                    ? 'A quotation was accepted'
                    : 'Cancelled'}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}