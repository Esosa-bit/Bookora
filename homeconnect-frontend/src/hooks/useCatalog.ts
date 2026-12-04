import { useQuery } from '@tanstack/react-query';
import { fetchCatalog } from '@/api/catalog';

export const useCatalog = () => useQuery({
  queryKey: ['catalog'],
  queryFn: fetchCatalog,
  staleTime: 5 * 60 * 1000,
  refetchOnWindowFocus: true,
});
