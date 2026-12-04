import { z } from 'zod';

export const TICKET_CATEGORIES = ['account', 'booking', 'payment', 'business', 'other'] as const;

export const createTicketSchema = z.object({
  subject: z.string().trim().min(5, 'Give a short subject').max(120),
  category: z.enum(TICKET_CATEGORIES),
  body: z.string().trim().min(10, 'Tell us a little more').max(2000),
});

export const ticketMessageSchema = z.object({ body: z.string().trim().min(1).max(2000) });
export const ticketStatusSchema = z.object({ status: z.enum(['open', 'in_progress', 'closed']) });

/** The public contact form (no login needed). */
export const contactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(120),
  subject: z.string().trim().min(5).max(120),
  body: z.string().trim().min(10).max(2000),
});

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type ContactInput = z.infer<typeof contactSchema>;