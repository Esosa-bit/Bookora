import { db, type Db } from '../pool';

export interface StateDto {
  id: number;
  code: string;
  name: string;
}
export interface LgaDto {
  id: number;
  stateId: number;
  name: string;
}
export interface NeighbourhoodDto {
  id: number;
  name: string;
}

export async function listStates(d: Db = db): Promise<StateDto[]> {
  const result = await d.query<StateDto>('SELECT id, code, name FROM states WHERE is_active ORDER BY name');
  return result.rows;
}

export async function stateExists(id: number, d: Db = db): Promise<boolean> {
  const result = await d.query('SELECT 1 FROM states WHERE id = $1', [id]);
  return result.rows.length > 0;
}

export async function listLgasByState(stateId: number, d: Db = db): Promise<LgaDto[]> {
  const result = await d.query<LgaDto>(
    'SELECT id, state_id AS "stateId", name FROM lgas WHERE state_id = $1 AND is_active ORDER BY name',
    [stateId],
  );
  return result.rows;
}

export async function listNeighbourhoods(lgaId: number, d: Db = db): Promise<NeighbourhoodDto[]> {
  const result = await d.query<NeighbourhoodDto>(
    'SELECT id, name FROM neighbourhoods WHERE lga_id = $1 ORDER BY name',
    [lgaId],
  );
  return result.rows;
}

export async function lgaBelongsToState(lgaId: number, stateId: number, d: Db = db): Promise<boolean> {
  const result = await d.query('SELECT 1 FROM lgas WHERE id = $1 AND state_id = $2', [lgaId, stateId]);
  return result.rows.length > 0;
}

/** How many (lga, state) pairs are real. Compare with the number you sent. */
export async function countValidLgaPairs(lgaIds: number[], stateIds: number[], d: Db = db): Promise<number> {
  const result = await d.query<{ count: number }>(
    `SELECT COUNT(*)::int AS count
     FROM unnest($1::int[], $2::int[]) AS t(lga_id, state_id)
     JOIN lgas l ON l.id = t.lga_id AND l.state_id = t.state_id`,
    [lgaIds, stateIds],
  );
  return result.rows[0]?.count ?? 0;
}

export async function countExistingStates(ids: number[], d: Db = db): Promise<number> {
  const result = await d.query<{ count: number }>(
    'SELECT COUNT(*)::int AS count FROM states WHERE id = ANY($1::int[])',
    [ids],
  );
  return result.rows[0]?.count ?? 0;
}