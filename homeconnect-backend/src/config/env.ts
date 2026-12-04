import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  FRONTEND_URL: z.string().url(),
  CORS_ALLOWED_ORIGINS: z.string().min(1),
  DATABASE_URL: z.string().min(1),
  DATABASE_URL_DIRECT: z.string().optional(),

  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  COOKIE_DOMAIN: z.string().optional(),

  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default('Bookora <onboarding@resend.dev>'),

  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  PAYSTACK_SECRET_KEY: z.string().optional(),
  PAYSTACK_PUBLIC_KEY: z.string().optional(),
  PAYSTACK_BASE_URL: z.string().url().default('https://api.paystack.co'),
  PAYSTACK_FEE_BEARER: z.enum(['account', 'subaccount']).default('account'),
  REMINDERS_ENABLED: z.enum(['true', 'false']).default('false'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment configuration:');
  console.error(JSON.stringify(parsed.error.flatten().fieldErrors, null, 2));
  process.exit(1);
}

const data = parsed.data;

export const env = {
  ...data,
  FRONTEND_URL: data.FRONTEND_URL.replace(/\/$/, ''),
  DATABASE_URL_DIRECT: data.DATABASE_URL_DIRECT || undefined,
  COOKIE_DOMAIN: data.COOKIE_DOMAIN || undefined,
  RESEND_API_KEY: data.RESEND_API_KEY || undefined,
  CLOUDINARY_CLOUD_NAME: data.CLOUDINARY_CLOUD_NAME || undefined,
  CLOUDINARY_API_KEY: data.CLOUDINARY_API_KEY || undefined,
  CLOUDINARY_API_SECRET: data.CLOUDINARY_API_SECRET || undefined,
  PAYSTACK_SECRET_KEY: data.PAYSTACK_SECRET_KEY || undefined,
  PAYSTACK_PUBLIC_KEY: data.PAYSTACK_PUBLIC_KEY || undefined,
  PAYSTACK_BASE_URL: data.PAYSTACK_BASE_URL.replace(/\/$/, ''),
    remindersEnabled: data.REMINDERS_ENABLED === 'true',
  corsOrigins: data.CORS_ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  isProduction: data.NODE_ENV === 'production',
  isTest: data.NODE_ENV === 'test',
};