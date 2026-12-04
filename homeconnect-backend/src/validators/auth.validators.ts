import { z } from 'zod';
import { locationFields, nigerianPhone } from './common.validators';

const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(254);

// bcrypt only uses the first 72 bytes, so we cap there.
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must include a letter')
  .regex(/\d/, 'Password must include a number');

const token = z.string().min(20).max(200);

const accountFields = {
  fullName: z.string().trim().min(2, 'Enter your full name').max(100),
  email,
  phone: nigerianPhone,
  password,
};

const customerRegister = z.object({
  role: z.literal('customer'),
  ...accountFields,
  ...locationFields,
});

const businessRegister = z.object({
  role: z.literal('business'),
  ...accountFields,
  ...locationFields,
  businessName: z.string().trim().min(2, 'Enter your business name').max(120),
  businessType: z.enum(['individual', 'registered_company']),
  address: z.string().trim().min(5, 'Enter the business street address').max(200),
});

// Admins can never self-register: 'admin' is not an accepted role here.
export const registerSchema = z.discriminatedUnion('role', [customerRegister, businessRegister]);

export const loginSchema = z.object({ email, password: z.string().min(1).max(128) });
export const verifyEmailSchema = z.object({ token });
export const forgotPasswordSchema = z.object({ email });
export const resetPasswordSchema = z.object({ token, password });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;