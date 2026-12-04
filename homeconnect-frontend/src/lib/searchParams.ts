import { nairaToKobo } from '@/lib/money';
import type { SearchSort } from '@/types/catalog';

export const FILTER_KEYS = [
  'categoryId',
  'serviceId',
  'stateId',
  'lgaId',
  'neighbourhood',
  'budgetMin',
  'budgetMax',
  'flexible',
  'date',
  'emergency',
  'sort',
  'page',
] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];
export type Filters = Record<FilterKey, string>;

export const SORT_LABELS: Record<SearchSort, string> = {
  best_match: 'Best match',
  lowest_price: 'Lowest price',
  highest_rated: 'Highest rated',
  most_experienced: 'Most experienced',
  soonest_available: 'Soonest available',
};

const DEFAULT_SORT = 'best_match';

export const emptyFilters = (): Filters => ({
  categoryId: '',
  serviceId: '',
  stateId: '',
  lgaId: '',
  neighbourhood: '',
  budgetMin: '',
  budgetMax: '',
  flexible: '',
  date: '',
  emergency: '',
  sort: DEFAULT_SORT,
  page: '1',
});

export function readFilters(params: URLSearchParams): Filters {
  const filters = emptyFilters();
  for (const key of FILTER_KEYS) {
    const value = params.get(key);
    if (value) filters[key] = value;
  }
  return filters;
}

/** Only non-default values are written, keeping URLs short. */
export function writeFilters(filters: Filters): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const value = filters[key].trim();
    if (!value) continue;
    if (key === 'sort' && value === DEFAULT_SORT) continue;
    if (key === 'page' && value === '1') continue;
    params.set(key, value);
  }
  return params;
}

/** What the API expects: budgets in kobo, `date` named `preferredDate`. */
export function toApiParams(filters: Filters): Record<string, string> {
  const out: Record<string, string> = {};
  const copy = (key: FilterKey, name: string = key) => {
    const value = filters[key].trim();
    if (value) out[name] = value;
  };
  (['categoryId', 'serviceId', 'stateId', 'lgaId', 'neighbourhood', 'sort', 'page'] as const).forEach((key) => copy(key));
  copy('date', 'preferredDate');

  for (const key of ['budgetMin', 'budgetMax'] as const) {
    const text = filters[key].trim();
    const naira = Number(text);
    if (text && Number.isFinite(naira) && naira >= 0) out[key] = String(nairaToKobo(naira));
  }
  if (filters.flexible === 'true') out.flexible = 'true';
  if (filters.emergency === 'true') out.emergency = 'true';
  return out;
}