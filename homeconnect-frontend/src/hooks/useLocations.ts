import { useQuery } from '@tanstack/react-query';
import { fetchLgas, fetchNeighbourhoods, fetchStates } from '@/api/locations';

export const useStates = () =>
  useQuery({ queryKey: ['states'], queryFn: fetchStates, staleTime: Infinity });

export const useLgas = (stateId: number) =>
  useQuery({
    queryKey: ['lgas', stateId],
    queryFn: () => fetchLgas(stateId),
    enabled: stateId > 0,
    staleTime: Infinity,
  });

export const useNeighbourhoods = (lgaId: number) =>
  useQuery({
    queryKey: ['neighbourhoods', lgaId],
    queryFn: () => fetchNeighbourhoods(lgaId),
    enabled: lgaId > 0,
    staleTime: Infinity,
  });