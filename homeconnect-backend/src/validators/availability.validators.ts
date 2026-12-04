import { z } from 'zod';
import { isRealDate } from '../utils/date';

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM (24-hour)');

export const availabilitySchema = z
  .object({
    acceptsEmergency: z.boolean(),
    hours: z
      .array(
        z.object({
          weekday: z.number().int().min(0).max(6),
          isOpen: z.boolean(),
          openTime: time.nullable(),
          closeTime: time.nullable(),
        }),
      )
      .length(7, 'Send all 7 days'),
  })
  .superRefine((value, ctx) => {
    if (new Set(value.hours.map((h) => h.weekday)).size !== 7) {
      ctx.addIssue({ code: 'custom', path: ['hours'], message: 'Each weekday must appear once' });
    }
    value.hours.forEach((day, index) => {
      if (day.isOpen && (!day.openTime || !day.closeTime || day.closeTime <= day.openTime)) {
        ctx.addIssue({ code: 'custom', path: ['hours', index], message: 'Closing time must be after opening time' });
      }
    });
  });

export const unavailableDateSchema = z.object({
  date: z.string().refine(isRealDate, 'Enter a valid date'),
  reason: z.string().trim().max(120),
});

export type AvailabilityInput = z.infer<typeof availabilitySchema>;
export type UnavailableDateInput = z.infer<typeof unavailableDateSchema>;