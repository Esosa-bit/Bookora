import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { fetchHealth } from '@/api/health';
import { getErrorMessage } from '@/api/client';

export function ApiStatusCard() {
  const { data, error, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
  });

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">Backend connection</h2>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          Recheck
        </button>
      </div>

      <div className="mt-3 text-sm">
        {isPending && (
          <p className="flex items-center gap-2 text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking API…
          </p>
        )}

        {isError && (
          <p className="flex items-start gap-2 text-red-600">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{getErrorMessage(error)}</span>
          </p>
        )}

        {data && (
          <div className="space-y-1 text-slate-600">
            <p className="flex items-center gap-2 font-medium text-emerald-600">
              <CheckCircle2 className="h-4 w-4" /> API is online
            </p>
            <p>
              {data.service} · {data.environment}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}