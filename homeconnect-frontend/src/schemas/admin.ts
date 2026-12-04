import { z } from 'zod';

export const categoryFormSchema = z.object({
  name: z.string().trim().min(2, 'Enter a name').max(80),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,60}$/, 'Use lowercase letters, numbers and dashes'),
  description: z.string().trim().max(300),
  icon: z.string().trim().max(40),
  sortOrder: z.number().int('Whole number').min(0).max(1000),
  isActive: z.boolean(),
});
export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

export const faqFormSchema = z.object({
  question: z.string().trim().min(5, 'Write the question').max(200),
  answer: z.string().trim().min(5, 'Write the answer').max(2000),
  category: z.string().trim().min(2, 'Enter a group, e.g. Customers').max(40),
  sortOrder: z.number().int('Whole number').min(0).max(1000),
  isPublished: z.boolean(),
});
export type FaqFormValues = z.infer<typeof faqFormSchema>;

export const announcementFormSchema = z.object({
  title: z.string().trim().min(3, 'Add a title').max(120),
  body: z.string().trim().min(5, 'Write the message').max(1000),
  audience: z.enum(['all', 'customers', 'businesses']),
});
export type AnnouncementFormValues = z.infer<typeof announcementFormSchema>;

export const settingsFormSchema = z.object({
  siteName: z.string().trim().min(2, 'Enter the site name').max(80),
  supportEmail: z.string().trim().email('Enter a valid email address').max(120),
  supportPhone: z.string().trim().max(30),
  officeAddress: z.string().trim().max(200),
});
export type SettingsFormValues = z.infer<typeof settingsFormSchema>;

export const contactFormSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(80),
  email: z.string().trim().email('Enter a valid email address').max(120),
  subject: z.string().trim().min(5, 'Give a short subject').max(120),
  body: z.string().trim().min(10, 'Tell us a little more').max(2000),
});
export type ContactFormValues = z.infer<typeof contactFormSchema>;

export const ticketFormSchema = z.object({
  subject: z.string().trim().min(5, 'Give a short subject').max(120),
  category: z.enum(['account', 'booking', 'payment', 'business', 'other']),
  body: z.string().trim().min(10, 'Tell us a little more').max(2000),
});
export type TicketFormValues = z.infer<typeof ticketFormSchema>;