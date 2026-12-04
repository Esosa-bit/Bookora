import { apiClient } from './client';
import type { CatalogCategory } from '@/types/catalog';
import { filterBookoraCategories } from '@/lib/bookoraCatalog';

export async function fetchCatalog(): Promise<CatalogCategory[]> {
  const response = await apiClient.get('/catalog');
  const categories = response.data.data.categories as CatalogCategory[];
  return filterBookoraCategories(categories);
}
