import { describe, expect, it } from 'vitest';
import { AppError } from '../src/utils/AppError';
import { deriveCoverageAreas } from '../src/utils/coverage';

const home = { stateId: 25, lgaId: 250 };

describe('deriveCoverageAreas', () => {
  it('local covers only the home LGA', () => {
    expect(deriveCoverageAreas(home, 'local', [])).toEqual([{ stateId: 25, lgaId: 250 }]);
  });

  it('entire_state covers the whole home state', () => {
    expect(deriveCoverageAreas(home, 'entire_state', [])).toEqual([{ stateId: 25, lgaId: null }]);
  });

  it('multiple_lgas always includes the home LGA and removes duplicates', () => {
    const areas = deriveCoverageAreas(home, 'multiple_lgas', [
      { stateId: 25, lgaId: 251 },
      { stateId: 25, lgaId: 250 },
    ]);
    expect(areas).toEqual([
      { stateId: 25, lgaId: 250 },
      { stateId: 25, lgaId: 251 },
    ]);
  });

  it('multiple_lgas needs at least one extra LGA', () => {
    expect(() => deriveCoverageAreas(home, 'multiple_lgas', [])).toThrow(AppError);
  });

  it('multiple_lgas rejects LGAs from another state', () => {
    expect(() => deriveCoverageAreas(home, 'multiple_lgas', [{ stateId: 9, lgaId: 90 }])).toThrow(AppError);
  });

  it('multiple_states needs a state other than home', () => {
    expect(() => deriveCoverageAreas(home, 'multiple_states', [{ stateId: 25, lgaId: null }])).toThrow(AppError);
    expect(deriveCoverageAreas(home, 'multiple_states', [{ stateId: 9, lgaId: null }])).toEqual([
      { stateId: 25, lgaId: null },
      { stateId: 9, lgaId: null },
    ]);
  });
});