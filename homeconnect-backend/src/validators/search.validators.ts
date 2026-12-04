import { z } from 'zod';
import { isRealDate, lagosToday } from '../utils/date';

export const SEARCH_SORTS = ['best_match', 'lowest_price', 'highest_rated', 'most_experienced', 'soonest_available'] as const;
export type SearchSort = (typeof SEARCH_SORTS)[number];

const blankToUndefined = (value: unknown) => (value === '' ? undefined : value);

const id = z.preprocess(blankToUndefined, z.coerce.number().int().positive().optional());
const kobo = z.preprocess(blankToUndefined, z.coerce.number().int().min(0).max(10_000_000_000).optional());
const flag = z.enum(['true', 'false']).optional();

export const searchQuerySchema = z
  .object({
    categoryId: id,
    serviceId: id,
    stateId: id,
    lgaId: id,
    neighbourhood: z.string().trim().max(100).optional(),
    budgetMin: kobo,
    budgetMax: kobo,
    flexible: flag,
    preferredDate: z.preprocess(
      blankToUndefined,
      z.string().refine(isRealDate, 'Enter a valid date (YYYY-MM-DD)').optional(),
    ),
    emergency: flag,
    sort: z.enum(SEARCH_SORTS).default('best_match'),
    page: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(500).default(1)),
    pageSize: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(30).default(12)),
  })
  .superRefine((value, ctx) => {
    if (value.lgaId !== undefined && value.stateId === undefined) {
      ctx.addIssue({ code: 'custom', path: ['stateId'], message: 'Choose a state to search by LGA' });
    }
    if (value.budgetMin !== undefined && value.budgetMax !== undefined && value.budgetMin > value.budgetMax) {
      ctx.addIssue({ code: 'custom', path: ['budgetMax'], message: 'Maximum budget must not be below the minimum' });
    }
    if (value.preferredDate !== undefined && value.preferredDate < lagosToday()) {
      ctx.addIssue({ code: 'custom', path: ['preferredDate'], message: 'Preferred date cannot be in the past' });
    }
  });

export type SearchQuery = z.infer<typeof searchQuerySchema>;