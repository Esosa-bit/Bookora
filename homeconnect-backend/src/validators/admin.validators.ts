import { z } from 'zod';
import { isRealDate } from '../utils/date';

/** Shared by every admin list. Blank filters mean "no filter". */
export const listQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.string().trim().max(30).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const setActiveSchema = z.object({ isActive: z.boolean() });

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,60}$/, 'Use lowercase letters, numbers and dashes'),
  description: z.string().trim().max(300),
  icon: z.string().trim().max(40),
  sortOrder: z.number().int().min(0).max(1000),
  isActive: z.boolean(),
});

export const serviceSchema = z.object({
  categoryId: z.number().int().positive(),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(300),
  isActive: z.boolean(),
});

export const neighbourhoodSchema = z.object({ lgaId: z.number().int().positive(), name: z.string().trim().min(2).max(100) });

export const faqSchema = z.object({
  question: z.string().trim().min(5).max(200),
  answer: z.string().trim().min(5).max(2000),
  category: z.string().trim().min(2).max(40),
  sortOrder: z.number().int().min(0).max(1000),
  isPublished: z.boolean(),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(5).max(1000),
  audience: z.enum(['all', 'customers', 'businesses']),
});

export const settingsSchema = z.object({
  siteName: z.string().trim().min(2).max(80),
  supportEmail: z.string().trim().email().max(120),
  supportPhone: z.string().trim().max(30),
  officeAddress: z.string().trim().max(200),
});

export const planSchema = z.object({
  name: z.string().trim().min(2).max(60),
  priceKobo: z.number().int().min(0).max(100_000_000),
  featuredSlots: z.number().int().min(0).max(20),
  description: z.string().trim().max(300),
  isActive: z.boolean(),
});

export const assignPlanSchema = z.object({ planId: z.number().int().positive() });

export const featuredSchema = z
  .object({
    businessId: z.string().uuid(),
    startsOn: z.string().refine(isRealDate, 'Enter a valid date'),
    endsOn: z.string().refine(isRealDate, 'Enter a valid date'),
    note: z.string().trim().max(200).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.endsOn < value.startsOn) {
      ctx.addIssue({ code: 'custom', path: ['endsOn'], message: 'The end date cannot be before the start date' });
    }
  });

export const reportQuerySchema = z.object({ days: z.coerce.number().int().min(7).max(180).default(30) });
export const activityQuerySchema = z.object({
  action: z.string().trim().max(60).optional(),
  entityType: z.string().trim().max(40).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});