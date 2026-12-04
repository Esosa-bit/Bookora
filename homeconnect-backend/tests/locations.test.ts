import { describe, expect, it } from 'vitest';
import { NIGERIA_LOCATIONS, SAMPLE_NEIGHBOURHOODS } from '../src/data/nigeriaLocations';

const EXPECTED_LGA_COUNTS: Record<string, number> = {
  AB: 17, AD: 21, AK: 31, AN: 21, BA: 20, BY: 8, BE: 23, BO: 27, CR: 18, DE: 25, EB: 13, ED: 18, EK: 16,
  EN: 17, FC: 6, GO: 11, IM: 27, JI: 27, KD: 23, KN: 44, KT: 34, KE: 21, KO: 21, KW: 16, LA: 20, NA: 13,
  NI: 25, OG: 20, ON: 18, OS: 30, OY: 33, PL: 17, RI: 23, SO: 23, TA: 16, YO: 17, ZA: 14,
};

describe('Nigerian locations dataset', () => {
  it('has 36 states plus the FCT', () => {
    expect(NIGERIA_LOCATIONS).toHaveLength(37);
    expect(new Set(NIGERIA_LOCATIONS.map((s) => s.code)).size).toBe(37);
  });

  it('has exactly 774 LGAs', () => {
    expect(NIGERIA_LOCATIONS.reduce((sum, s) => sum + s.lgas.length, 0)).toBe(774);
  });

  it('has the right number of LGAs in every state', () => {
    for (const state of NIGERIA_LOCATIONS) {
      expect(state.lgas.length, `${state.name} LGA count`).toBe(EXPECTED_LGA_COUNTS[state.code]);
    }
  });

  it('has no duplicate LGA inside a state and no blank names', () => {
    for (const state of NIGERIA_LOCATIONS) {
      expect(new Set(state.lgas).size, `${state.name} duplicates`).toBe(state.lgas.length);
      expect(state.lgas.every((name) => name.trim().length > 0)).toBe(true);
    }
  });

  it('keeps LGAs state-specific (Lagos and Edo differ)', () => {
    const lagos = NIGERIA_LOCATIONS.find((s) => s.code === 'LA')?.lgas ?? [];
    const edo = NIGERIA_LOCATIONS.find((s) => s.code === 'ED')?.lgas ?? [];
    expect(lagos).toContain('Ikeja');
    expect(lagos).not.toContain('Oredo');
    expect(edo).toContain('Oredo');
  });

  it('only suggests neighbourhoods for LGAs that exist', () => {
    for (const group of SAMPLE_NEIGHBOURHOODS) {
      const state = NIGERIA_LOCATIONS.find((s) => s.code === group.stateCode);
      expect(state?.lgas, `${group.stateCode}/${group.lga}`).toContain(group.lga);
    }
  });
});