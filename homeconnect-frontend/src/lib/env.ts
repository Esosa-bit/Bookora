import { z } from 'zod';

const envSchema = z.object({
  VITE_API_URL: z.string().url(),
});

// Fails loudly at startup if the variable is missing.
export const env = envSchema.parse(import.meta.env);