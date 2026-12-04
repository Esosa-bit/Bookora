import * as search from '../database/repositories/search.repository';
import { flexibleCeiling } from '../utils/budget';
import type { SearchQuery } from '../validators/search.validators';
import { assertLgaInState } from './location.service';

const LOCATION_MATCH = ['any', 'covers_state', 'covers_lga', 'home'] as const;

export async function searchBusinesses(query: SearchQuery, onlyBusinessIds: string[] | null = null) {
  if (query.stateId !== undefined && query.lgaId !== undefined) {
    await assertLgaInState(query.stateId, query.lgaId);
  }

  const flexibleBudget = query.flexible === 'true';
  const budgetMaxKobo = query.budgetMax ?? null;

  const rows = await search.searchBusinesses({
    categoryId: query.categoryId ?? null,
    serviceId: query.serviceId ?? null,
    stateId: query.stateId ?? null,
    lgaId: query.lgaId ?? null,
    neighbourhood: query.neighbourhood ? query.neighbourhood : null,
    budgetMinKobo: query.budgetMin ?? null,
    onlyBusinessIds: null,
    budgetMaxKobo,
    flexibleBudget,
    flexMaxKobo: flexibleCeiling(budgetMaxKobo, flexibleBudget),
    preferredDate: query.preferredDate ?? null,
    emergencyOnly: query.emergency === 'true',
    sort: query.sort,
    limit: query.pageSize,
    offset: (query.page - 1) * query.pageSize,
  });

  const total = rows[0]?.total ?? 0;
  const results = rows.map(({ total: _total, score: _score, locationLevel, badges, ...rest }) => ({
    ...rest,
    badges,
    locationMatch: LOCATION_MATCH[locationLevel],
  }));

  return {
    results,
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}