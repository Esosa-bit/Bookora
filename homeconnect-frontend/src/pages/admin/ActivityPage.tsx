import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { fetchActivity } from '@/api/admin';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { Pagination } from '@/features/admin/AdminList';

export function AdminActivityPage() {
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [applied, setApplied] = useState({ action: '', entityType: '' });
  const [page, setPage] = useState(1);

  const { data, isPending, isError, error } = useQuery({
    queryKey: ['admin', 'activity', applied, page],
    queryFn: () => fetchActivity({ action: applied.action, entityType: applied.entityType, page }),
  });

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-900">Activity log</h1>
        <p className="text-sm text-slate-600">A record of important admin actions: who did what, and when. It cannot be edited.</p>
      </div>

      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => { event.preventDefault(); setApplied({ action: action.trim(), entityType: entityType.trim() }); setPage(1); }}
      >
        <FormField label="Action (e.g. review.hidden)" value={action} onChange={(e) => setAction(e.target.value)} />
        <FormField label="About (e.g. dispute, user)" value={entityType} onChange={(e) => setEntityType(e.target.value)} />
        <Button type="submit">Filter</Button>
      </form>

      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
            <tr><th className="p-3">When</th><th className="p-3">Who</th><th className="p-3">Action</th><th className="p-3">About</th><th className="p-3">Details</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data?.items.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-slate-500">Nothing recorded.</td></tr>}
            {data?.items.map((entry) => (
              <tr key={entry.id}>
                <td className="whitespace-nowrap p-3">{new Date(entry.createdAt).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                <td className="p-3">{entry.actorName ?? (entry.actorRole === 'system' ? 'System' : 'Unknown')}</td>
                <td className="p-3 font-mono text-xs">{entry.action}</td>
                <td className="p-3 text-xs text-slate-600">{entry.entityType}{entry.entityId ? ` · ${entry.entityId.slice(0, 8)}` : ''}</td>
                <td className="p-3 text-xs text-slate-600">{Object.keys(entry.details).length ? JSON.stringify(entry.details) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && <Pagination meta={data.meta} onPage={setPage} />}
    </section>
  );
}