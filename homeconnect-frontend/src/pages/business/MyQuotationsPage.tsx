import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '@/api/client';
import { fetchMyQuotations } from '@/api/jobs';
import { StatusBadge } from '@/components/StatusBadge';
import { QUOTATION_STATUS_LABELS, quotationTone } from '@/lib/jobLabels';
import { formatNaira } from '@/lib/money';
import { formatShortDate } from '@/lib/schedule';

export function MyQuotationsPage() {
  const { data, isPending, isError, error } = useQuery({ queryKey: ['business', 'quotations'], queryFn: fetchMyQuotations });

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">My quotations</h1>
      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      {data && data.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          You have not sent a quotation yet. Open a job request to send one.
        </p>
      )}
      <ul className="space-y-3">
        {data?.map((item) => (
          <li key={item.id}>
            <Link to={`/business/requests/${item.requestId}`} className="block rounded-2xl border border-slate-200 bg-white p-4 hover:border-brand-500">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">{item.requestTitle}</p>
                  <p className="text-xs text-slate-500">{item.serviceName}</p>
                </div>
                <div className="flex items-center gap-2">
                  {item.expired && <StatusBadge label="Expired" tone="amber" />}
                  <StatusBadge label={QUOTATION_STATUS_LABELS[item.status]} tone={quotationTone(item.status)} />
                </div>
              </div>
              <p className="mt-2 text-sm text-slate-700">
                {formatNaira(item.totalKobo)} · valid until {formatShortDate(item.validUntil)}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}