import type { Db } from '../database/pool';
import * as locations from '../database/repositories/location.repository';
import { AppError } from '../utils/AppError';

export const getStates = () => locations.listStates();
export const getNeighbourhoods = (lgaId: number) => locations.listNeighbourhoods(lgaId);

export async function getLgas(stateId: number) {
  if (!(await locations.stateExists(stateId))) throw AppError.notFound('State not found');
  return locations.listLgasByState(stateId);
}

/** Friendly check. The database composite foreign key is the safety net behind it. */
export async function assertLgaInState(stateId: number, lgaId: number, d?: Db): Promise<void> {
  if (!(await locations.lgaBelongsToState(lgaId, stateId, d))) {
    throw AppError.badRequest('The selected LGA does not belong to the selected state');
  }
}