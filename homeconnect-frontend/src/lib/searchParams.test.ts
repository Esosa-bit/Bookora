import { describe, expect, it } from 'vitest';
import { emptyFilters, readFilters, toApiParams, writeFilters } from './searchParams';

describe('search filters', () => {
  it('converts naira budgets to kobo and renames the date', () => {
    const api = toApiParams({ ...emptyFilters(), budgetMin: '10000', budgetMax: '30000', date: '2030-01-05' });
    expect(api.budgetMin).toBe('1000000');
    expect(api.budgetMax).toBe('3000000');
    expect(api.preferredDate).toBe('2030-01-05');
  });

  it('drops blank filters and bad budget text', () => {
    const api = toApiParams({ ...emptyFilters(), budgetMax: 'abc', neighbourhood: '  ' });
    expect(api).not.toHaveProperty('budgetMax');
    expect(api).not.toHaveProperty('neighbourhood');
  });

  it('only sends flexible and emergency when ticked', () => {
    expect(toApiParams({ ...emptyFilters(), flexible: 'true', emergency: 'true' })).toMatchObject({
      flexible: 'true',
      emergency: 'true',
    });
    expect(toApiParams(emptyFilters())).not.toHaveProperty('flexible');
  });

  it('keeps URLs short and round-trips', () => {
    expect(writeFilters(emptyFilters()).toString()).toBe('');
    const filters = { ...emptyFilters(), stateId: '25', lgaId: '250', sort: 'lowest_price' };
    expect(readFilters(writeFilters(filters))).toEqual(filters);
  });
});