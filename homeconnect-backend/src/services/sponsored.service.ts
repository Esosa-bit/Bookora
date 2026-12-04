import * as growth from '../database/repositories/growth.repository';
import { lagosToday } from '../utils/date';
import type { SearchQuery } from '../validators/search.validators';
import { searchBusinesses } from './search.service';

/**
 * The Sponsored slot: featured businesses that ALSO match this search (service, place, budget),
 * best match first, at most two. The normal results are ranked separately and are not changed by this.
 */
export async function getSponsored(query: SearchQuery) {
  const featuredIds = await growth.listActiveBusinessIds(lagosToday());
  if (featuredIds.length === 0) return [];
  const { results } = await searchBusinesses({ ...query, sort: 'best_match', page: 1, pageSize: 2 }, featuredIds);
  return results;
}