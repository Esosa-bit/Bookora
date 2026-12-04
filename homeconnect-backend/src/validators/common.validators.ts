import { z } from 'zod';

export const nigerianPhone = z
  .string()
  .trim()
  .regex(/^(?:\+234|0)[789][01]\d{8}$/, 'Enter a valid Nigerian phone number');

/** State, LGA and neighbourhood. Spread into object schemas. */
export const locationFields = {
  stateId: z.number().int().positive('Select a state'),
  lgaId: z.number().int().positive('Select a local government area'),
  neighbourhood: z.string().trim().min(2, 'Enter a city or neighbourhood').max(100),
};

export const parseUuid = (value: unknown): string => z.string().uuid('Invalid id').parse(value);
export const parseIntId = (value: unknown): number => z.coerce.number().int().positive().parse(value);