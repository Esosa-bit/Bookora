import { useQuery } from '@tanstack/react-query';
import { Loader2, Siren } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '@/api/client';
import { fetchJobRequests } from '@/api/jobs';
import { StatusBadge } from '@/components/StatusBadge';
import { jobState } from '@/features/jobs/jobState';
import { formatNaira } from '@/lib/money';

export function JobRequestsPage() {
  const { data, isPending, isError, error } = useQuery({ queryKey: ['business', 'requests'], queryFn: fetchJobRequests });

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-900">Job requests</h1>
        <p className="text-sm text-slate-600">Customers near you who need a service you offer. Send a quotation to compete for the job.</p>
      </div>

      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      {data && data.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          No requests yet. Make sure you have listed your services and your coverage area.
        </p>
      )}

      <ul className="space-y-3">
        {data?.map((request) => {
          const state = jobState(request);
          return (
            <li key={request.id}>
              <Link to={`/business/requests/${request.id}`} className="block rounded-2xl border border-slate-200 bg-white p-4 hover:border-brand-500">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">{request.title}</p>
                    <p className="text-xs text-slate-500">
                      {request.serviceName} · {request.neighbourhood}, {request.lgaName}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {request.isEmergency && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                        <Siren className="h-3 w-3" /> Emergency
                      </span>
                    )}
                    <StatusBadge label={state.label} tone={state.tone} />
                  </div>
                </div>
                {request.quotationTotalKobo !== null && (
                  <p className="mt-2 text-sm text-slate-700">Your quotation: {formatNaira(request.quotationTotalKobo)}</p>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}