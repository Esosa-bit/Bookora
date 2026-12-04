import { z } from 'zod';

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^(?:\+234|0)[789][01]\d{8}$/, 'Enter a valid Nigerian phone number, e.g. 08031234567');

/** 0 means "not selected yet", so the friendly message shows instead of a type error. */
export const locationShape = {
  stateId: z.number().int().min(1, 'Select a state'),
  lgaId: z.number().int().min(1, 'Select a local government area'),
  neighbourhood: z.string().trim().min(2, 'Enter a city or neighbourhood').max(100),
};