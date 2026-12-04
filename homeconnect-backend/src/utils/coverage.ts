import { AppError } from './AppError';

export const COVERAGE_SCOPES = ['local', 'multiple_lgas', 'entire_state', 'multiple_states'] as const;
export type CoverageScope = (typeof COVERAGE_SCOPES)[number];

/** lgaId = null means the whole state. */
export interface Area {
  stateId: number;
  lgaId: number | null;
}

function dedupe(areas: Area[]): Area[] {
  const seen = new Set<string>();
  return areas.filter((area) => {
    const key = `${area.stateId}:${area.lgaId ?? '*'}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function deriveCoverageAreas(
  home: { stateId: number; lgaId: number },
  scope: CoverageScope,
  requested: Area[],
): Area[] {
  const primary: Area = { stateId: home.stateId, lgaId: home.lgaId };
  const wholeHomeState: Area = { stateId: home.stateId, lgaId: null };

  switch (scope) {
    case 'local':
      return [primary];
    case 'entire_state':
      return [wholeHomeState];
    case 'multiple_lgas': {
      if (requested.some((a) => a.lgaId === null || a.stateId !== home.stateId)) {
        throw AppError.badRequest('Choose LGAs within your own state');
      }
      const areas = dedupe([primary, ...requested]);
      if (areas.length < 2) throw AppError.badRequest('Choose at least one other LGA');
      return areas;
    }
    case 'multiple_states': {
      const others = requested.filter((a) => a.stateId !== home.stateId);
      if (others.length === 0) throw AppError.badRequest('Choose at least one state outside your own');
      return dedupe([wholeHomeState, ...others]);
    }
  }
}