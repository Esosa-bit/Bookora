import { z } from 'zod';
import { apiClient } from './client';

const healthSchema = z.object({
  status: z.string(),
  service: z.string(),
  environment: z.string(),
  timestamp: z.string(),
});

export type HealthData = z.infer<typeof healthSchema>;

export async function fetchHealth(): Promise<HealthData> {
  const response = await apiClient.get('/health');
  return healthSchema.parse(response.data.data); // validate the API response shape
}