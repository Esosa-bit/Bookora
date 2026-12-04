import { apiClient } from './client';
import type { Address, CustomerProfile } from '@/types/domain';

export interface LocationInput {
  stateId: number;
  lgaId: number;
  neighbourhood: string;
}
export interface AddressInput extends LocationInput {
  label: string;
  streetAddress: string;
  landmark: string;
  isDefault: boolean;
}

export async function fetchCustomerProfile(): Promise<CustomerProfile> {
  return (await apiClient.get('/customer/profile')).data.data.profile as CustomerProfile;
}

export async function updateCustomerProfile(
  input: LocationInput & { fullName: string; phone: string },
): Promise<CustomerProfile> {
  return (await apiClient.put('/customer/profile', input)).data.data.profile as CustomerProfile;
}

export async function fetchAddresses(): Promise<Address[]> {
  return (await apiClient.get('/customer/addresses')).data.data.addresses as Address[];
}

export async function createAddress(input: AddressInput): Promise<Address> {
  return (await apiClient.post('/customer/addresses', input)).data.data.address as Address;
}

export async function updateAddress(id: string, input: AddressInput): Promise<Address> {
  return (await apiClient.put(`/customer/addresses/${id}`, input)).data.data.address as Address;
}

export async function deleteAddress(id: string): Promise<void> {
  await apiClient.delete(`/customer/addresses/${id}`);
}