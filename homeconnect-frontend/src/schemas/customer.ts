import { z } from 'zod';
import { locationShape, phoneSchema } from './common';

export const addressFormSchema = z.object({
  label: z.string().trim().min(1, 'Give this address a name, e.g. Home').max(40),
  ...locationShape,
  streetAddress: z.string().trim().min(5, 'Enter the street address').max(200),
  landmark: z.string().trim().max(120),
  isDefault: z.boolean(),
});
export type AddressFormValues = z.infer<typeof addressFormSchema>;

export const profileFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(100),
  phone: phoneSchema,
  ...locationShape,
});
export type ProfileFormValues = z.infer<typeof profileFormSchema>;