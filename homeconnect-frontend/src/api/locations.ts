import { apiClient } from './client';
import type { Lga, Neighbourhood, State } from '@/types/domain';

export async function fetchStates(): Promise<State[]> {
  const response = await apiClient.get('/locations/states');
  return response.data.data.states as State[];
}

export async function fetchLgas(stateId: number): Promise<Lga[]> {
  const response = await apiClient.get(`/locations/states/${stateId}/lgas`);
  return response.data.data.lgas as Lga[];
}

export async function fetchNeighbourhoods(lgaId: number): Promise<Neighbourhood[]> {
  const response = await apiClient.get(`/locations/lgas/${lgaId}/neighbourhoods`);
  return response.data.data.neighbourhoods as Neighbourhood[];
}