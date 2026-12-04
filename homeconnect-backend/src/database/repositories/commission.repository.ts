import { db, type Db } from '../pool';

export interface CommissionHistoryRow {
  id: number;
  rateBps: number;
  effectiveFrom: Date;
  note: string | null;
  changedByName: string | null;
}

export async function getCurrentRateBps(d: Db = db): Promise<number> {
  const result = await d.query<{ rate_bps: number }>(
    'SELECT rate_bps FROM commission_settings WHERE effective_from <= NOW() ORDER BY effective_from DESC, id DESC LIMIT 1',
  );
  const row = result.rows[0];
  if (!row) throw new Error('No commission rate is configured');
  return row.rate_bps;
}

export async function insertRate(rateBps: number, adminId: string, note: string | null, d: Db = db): Promise<void> {
  await d.query('INSERT INTO commission_settings (rate_bps, created_by, note) VALUES ($1, $2, $3)', [rateBps, adminId, note]);
}

export async function listHistory(limit = 20, d: Db = db): Promise<CommissionHistoryRow[]> {
  const result = await d.query<CommissionHistoryRow>(
    `SELECT c.id, c.rate_bps AS "rateBps", c.effective_from AS "effectiveFrom", c.note, u.full_name AS "changedByName"
     FROM commission_settings c LEFT JOIN users u ON u.id = c.created_by
     ORDER BY c.effective_from DESC, c.id DESC LIMIT $1`,
    [limit],
  );
  return result.rows;
}