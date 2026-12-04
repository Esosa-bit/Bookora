import { z } from 'zod';
import { locationShape, phoneSchema } from './common';

export const ROLES = ['customer', 'business', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  fullName: z.string(),
  phone: z.string(),
  role: z.enum(ROLES),
  emailVerified: z.boolean(),
  createdAt: z.string(),
});
export type User = z.infer<typeof userSchema>;

export const sessionSchema = z.object({
  user: userSchema,
  accessToken: z.string(),
  csrfToken: z.string(),
});

const email = z.string().trim().email('Enter a valid email address');

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/\d/, 'Include at least one number');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
});
export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    role: z.enum(['customer', 'business']),
    fullName: z.string().trim().min(2, 'Enter your full name').max(100),
    email,
    phone: phoneSchema,
    password,
    confirmPassword: z.string(),
    ...locationShape,
    // Only required for businesses (checked below)
    businessName: z.string().trim().max(120),
    businessType: z.enum(['individual', 'registered_company']),
    address: z.string().trim().max(200),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Passwords do not match' });
    }
    if (data.role === 'business') {
      if (data.businessName.length < 2) {
        ctx.addIssue({ code: 'custom', path: ['businessName'], message: 'Enter your business name' });
      }
      if (data.address.length < 5) {
        ctx.addIssue({ code: 'custom', path: ['address'], message: 'Enter the business street address' });
      }
    }
  });
export type RegisterFormValues = z.infer<typeof registerSchema>;

/** What is actually sent to the API. */
export interface RegisterPayload {
  role: 'customer' | 'business';
  fullName: string;
  email: string;
  phone: string;
  password: string;
  stateId: number;
  lgaId: number;
  neighbourhood: string;
  businessName?: string;
  businessType?: 'individual' | 'registered_company';
  address?: string;
}

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;