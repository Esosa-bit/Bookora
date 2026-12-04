import { z } from 'zod';
import { locationShape, phoneSchema } from './common';

export const businessFormSchema = z.object({
  businessName: z.string().trim().min(2, 'Enter your business name').max(120),
  businessType: z.enum(['individual', 'registered_company']),
  description: z.string().trim().max(2000, 'Keep the description under 2000 characters'),
  yearsExperience: z.number().int('Enter a whole number').min(0, 'Cannot be negative').max(70),
  contactPhone: phoneSchema,
  contactEmail: z.union([z.literal(''), z.string().trim().email('Enter a valid email address')]),
  ...locationShape,
  address: z.string().trim().min(5, 'Enter the street address').max(200),
});
export type BusinessFormValues = z.infer<typeof businessFormSchema>;