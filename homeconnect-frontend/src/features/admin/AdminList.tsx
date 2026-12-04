import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/Button';
import type { ListMeta } from '@/types/trust';

/** List state lives in the address bar, so a filtered view can be shared or bookmarked. */
export function useListState() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const state = { q: params.get('q') ?? '', status: params.get('status') ?? '', verification: params.get('verification') ?? '', page };
  const apply = (patch: Partial<typeof state>) => {
    const next = { ...state, page: 1, ...patch };
    const out = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      if (value !== '' && !(key === 'page' && value === 1)) out.set(key, String(value));
    }
    setParams(out);
  };
  return { ...state, apply };
}

interface FilterBarProps {
  q: string;
  status: string;
  statuses?: { value: string; label: string }[];
  placeholder?: string;
  onApply: (value: { q: string; status: string }) => void;
}

export function FilterBar({ q, status, statuses, placeholder = 'Search', onApply }: FilterBarProps) {
  const [draftQ, setDraftQ] = useState(q);
  const [draftStatus, setDraftStatus] = useState(status);

  function submit(event: FormEvent) {
    event.preventDefault();
    onApply({ q: draftQ.trim(), status: draftStatus });
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-2" role="search">
      <input
        value={draftQ}
        onChange={(event) => setDraftQ(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-[200px] flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-brand-500"
      />
      {statuses && (
        <select
          value={draftStatus}
          onChange={(event) => setDraftStatus(event.target.value)}
          aria-label="Status"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
        >
          <option value="">Any status</option>
          {statuses.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      )}
      <Button type="submit">Search</Button>
    </form>
  );
}

export function Pagination({ meta, onPage }: { meta: ListMeta; onPage: (page: number) => void }) {
  if (meta.totalPages <= 1) return <p className="text-xs text-slate-500">{meta.total} result{meta.total === 1 ? '' : 's'}</p>;
  return (
    <div className="flex items-center justify-center gap-3">
      <Button variant="secondary" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
        Previous
      </Button>
      <span className="text-xs text-slate-600">
        Page {meta.page} of {meta.totalPages} ({meta.total} results)
      </span>
      <Button variant="secondary" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)}>
        Next
      </Button>
    </div>
  );
}