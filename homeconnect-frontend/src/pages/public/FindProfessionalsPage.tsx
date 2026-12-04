import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Loader2, SearchX } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { searchBusinesses } from '@/api/search';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { SelectField } from '@/components/SelectField';
import { BusinessResultCard } from '@/features/search/BusinessResultCard';
import { SearchFilters } from '@/features/search/SearchFilters';
import { readFilters, SORT_LABELS, toApiParams, writeFilters, type Filters } from '@/lib/searchParams';
import type { SearchSort } from '@/types/catalog';

export function FindProfessionalsPage() {
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const apiParams = toApiParams(filters);

  const { data, isPending, isError, error, isFetching, refetch } = useQuery({
    queryKey: ['search', apiParams],
    queryFn: () => searchBusinesses(apiParams),
    placeholderData: keepPreviousData, // keep showing the old results while new ones load
  });

  const apply = (next: Filters) => setParams(writeFilters(next));
  const goToPage = (page: number) => {
    apply({ ...filters, page: String(page) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // The filter form restarts only when the real filters change, not on sorting or paging.
  const filterKey = writeFilters({ ...filters, sort: 'best_match', page: '1' }).toString();

  return (
    <section className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-3xl font-bold text-brand-900">Find professionals</h1>
        <p className="mt-1 text-slate-600">Discover beauty professionals based on their services, location and your budget.</p>
      </div>

      <SearchFilters key={filterKey} initial={filters} onApply={apply} />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-slate-600" aria-live="polite">
          {data ? `${data.meta.total} professional${data.meta.total === 1 ? '' : 's'} found` : 'Searching…'}
        </p>
        <div className="w-52">
          <SelectField
            label="Sort by"
            value={filters.sort}
            onChange={(event) => apply({ ...filters, sort: event.target.value as SearchSort, page: '1' })}
          >
            {(Object.keys(SORT_LABELS) as SearchSort[]).map((sort) => (
              <option key={sort} value={sort}>
                {SORT_LABELS[sort]}
              </option>
            ))}
          </SelectField>
        </div>
      </div>

      {isPending && <Loader2 className="h-6 w-6 animate-spin text-brand-600" />}

      {isError && (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {getErrorMessage(error)}{' '}
          <button className="font-semibold underline" onClick={() => void refetch()}>
            Try again
          </button>
        </div>
      )}

      {data && data.results.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <SearchX className="mx-auto mb-2 h-7 w-7 text-slate-400" />
          <p className="font-medium text-slate-800">No professionals match these filters.</p>
          <p className="mt-1 text-sm text-slate-600">
            Try a wider budget, tick "My budget is flexible", or search a whole state instead of one LGA.
          </p>
        </div>
      )}

      {data && data.results.length > 0 && (
        <ul className={`space-y-4 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
          {data.results.map((result) => (
            <BusinessResultCard key={result.id} result={result} searchedByLga={Boolean(filters.lgaId)} />
          ))}
        </ul>
      )}

      {data && data.meta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="secondary" disabled={data.meta.page <= 1} onClick={() => goToPage(data.meta.page - 1)}>
            Previous
          </Button>
          <span className="text-sm text-slate-600">
            Page {data.meta.page} of {data.meta.totalPages}
          </span>
          <Button variant="secondary" disabled={data.meta.page >= data.meta.totalPages} onClick={() => goToPage(data.meta.page + 1)}>
            Next
          </Button>
        </div>
      )}
    </section>
  );
}