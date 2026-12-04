import { z } from 'zod';
import { BUSINESS_SETTABLE } from '../utils/bookingStatus';

export const bookingStatusSchema = z
  .object({
    status: z.enum(BUSINESS_SETTABLE),
    note: z.string().trim().max(500).optional(),
    assignedTo: z.string().trim().max(100).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.status === 'professional_assigned' && !value.assignedTo) {
      ctx.addIssue({ code: 'custom', path: ['assignedTo'], message: 'Enter the name of the professional' });
    }
  });

export type BookingStatusInput = z.infer<typeof bookingStatusSchema>;