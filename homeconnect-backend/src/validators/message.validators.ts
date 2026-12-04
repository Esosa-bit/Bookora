import { z } from 'zod';

export const sendMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Write a message first')
    .max(2000, 'Messages can be up to 2,000 characters'),
  /** Tags the message with the request it is about (used for questions before accepting a quotation). */
  requestId: z.string().uuid().optional(),
});

export const startWithBusinessSchema = z.object({
  businessId: z.string().uuid(),
  requestId: z.string().uuid().optional(),
});

export const aboutRequestSchema = z.object({ requestId: z.string().uuid() });

export type SendMessageInput = z.infer<typeof sendMessageSchema>;