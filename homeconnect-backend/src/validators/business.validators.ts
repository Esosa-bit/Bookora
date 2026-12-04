import { z } from 'zod';
import { COVERAGE_SCOPES } from '../utils/coverage';
import { locationFields, nigerianPhone } from './common.validators';

export const updateBusinessSchema = z.object({
  businessName: z.string().trim().min(2, 'Enter your business name').max(120),
  businessType: z.enum(['individual', 'registered_company']),
  description: z.string().trim().max(2000),
  yearsExperience: z.number().int().min(0).max(70),
  contactPhone: nigerianPhone,
  contactEmail: z.union([z.literal(''), z.string().trim().toLowerCase().email('Enter a valid email').max(254)]),
  ...locationFields,
  address: z.string().trim().min(5, 'Enter the street address').max(200),
});

const fee = z.number().int().min(0).max(100_000_000).nullable(); // max ₦1,000,000

export const coverageSchema = z.object({
  scope: z.enum(COVERAGE_SCOPES),
  areas: z
    .array(z.object({ stateId: z.number().int().positive(), lgaId: z.number().int().positive().nullable() }))
    .max(200),
  callOutFeeKobo: fee,
  transportFeeKobo: fee,
});

export type UpdateBusinessInput = z.infer<typeof updateBusinessSchema>;
export type CoverageInput = z.infer<typeof coverageSchema>;