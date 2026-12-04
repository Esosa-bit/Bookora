import { apiClient } from './client';
import type { SearchMeta, SearchResult } from '@/types/catalog';

export async function searchBusinesses(params: Record<string, string>): Promise<{ results: SearchResult[]; meta: SearchMeta }> {
  const response = await apiClient.get('/search/businesses', { params });
  return { results: response.data.data.results as SearchResult[], meta: response.data.meta as SearchMeta };
}