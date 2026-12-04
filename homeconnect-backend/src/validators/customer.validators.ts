import { z } from 'zod';
import { locationFields, nigerianPhone } from './common.validators';

export const updateCustomerProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(100),
  phone: nigerianPhone,
  ...locationFields,
});

export const addressSchema = z.object({
  label: z.string().trim().min(1, 'Give this address a name').max(40),
  ...locationFields,
  streetAddress: z.string().trim().min(5, 'Enter the street address').max(200),
  landmark: z.string().trim().max(120).optional(),
  isDefault: z.boolean().default(false),
});

export type UpdateCustomerProfileInput = z.infer<typeof updateCustomerProfileSchema>;
export type AddressInput = z.infer<typeof addressSchema>;