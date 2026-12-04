import { apiClient } from './client';
import type { AvailabilityState, BusinessServiceItem, HoursRow, PricingType } from '@/types/catalog';

export interface ServiceInput {
  serviceId: number;
  pricingType: PricingType;
  priceMinKobo: number | null;
  priceMaxKobo: number | null;
  inspectionFeeKobo: number | null;
  emergencyFeeKobo: number | null;
  materialsIncluded: boolean;
  notes: string;
  isActive: boolean;
}

export async function fetchMyServices(): Promise<BusinessServiceItem[]> {
  return (await apiClient.get('/business/me/services')).data.data.services as BusinessServiceItem[];
}

export async function createMyService(input: ServiceInput): Promise<BusinessServiceItem> {
  return (await apiClient.post('/business/me/services', input)).data.data.service as BusinessServiceItem;
}

export async function updateMyService(id: string, input: ServiceInput): Promise<BusinessServiceItem> {
  return (await apiClient.put(`/business/me/services/${id}`, input)).data.data.service as BusinessServiceItem;
}

export async function deleteMyService(id: string): Promise<void> {
  await apiClient.delete(`/business/me/services/${id}`);
}

export async function fetchAvailability(): Promise<AvailabilityState> {
  return (await apiClient.get('/business/me/availability')).data.data as AvailabilityState;
}

export async function saveAvailability(input: { acceptsEmergency: boolean; hours: HoursRow[] }): Promise<AvailabilityState> {
  return (await apiClient.put('/business/me/availability', input)).data.data as AvailabilityState;
}

export async function addUnavailableDate(input: { date: string; reason: string }): Promise<AvailabilityState> {
  return (await apiClient.post('/business/me/unavailable-dates', input)).data.data as AvailabilityState;
}

export async function removeUnavailableDate(id: string): Promise<AvailabilityState> {
  return (await apiClient.delete(`/business/me/unavailable-dates/${id}`)).data.data as AvailabilityState;
}