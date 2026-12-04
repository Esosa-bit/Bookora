import { Pool } from 'pg';
import { env } from '../config/env';
import { NIGERIA_LOCATIONS, SAMPLE_NEIGHBOURHOODS } from '../data/nigeriaLocations';

async function main(): Promise<void> {
  const pool = new Pool({ connectionString: env.DATABASE_URL_DIRECT ?? env.DATABASE_URL, max: 1 });
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    for (const state of NIGERIA_LOCATIONS) {
      const result = await client.query<{ id: number }>(
        `INSERT INTO states (code, name) VALUES ($1, $2)
         ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [state.code, state.name],
      );
      const stateId = result.rows[0]?.id;
      if (!stateId) throw new Error(`Could not upsert state ${state.name}`);

      await client.query(
        `INSERT INTO lgas (state_id, name)
         SELECT $1::int, UNNEST($2::text[])
         ON CONFLICT (state_id, name) DO NOTHING`,
        [stateId, state.lgas],
      );
    }

    for (const group of SAMPLE_NEIGHBOURHOODS) {
      await client.query(
        `INSERT INTO neighbourhoods (lga_id, name)
         SELECT l.id, n.name
         FROM lgas l
         JOIN states s ON s.id = l.state_id
         CROSS JOIN UNNEST($3::text[]) AS n(name)
         WHERE s.code = $1 AND l.name = $2
         ON CONFLICT (lga_id, name) DO NOTHING`,
        [group.stateCode, group.lga, group.names],
      );
    }

    const counts = await client.query<{ states: string; lgas: string; neighbourhoods: string }>(
      `SELECT (SELECT COUNT(*) FROM states) AS states,
              (SELECT COUNT(*) FROM lgas) AS lgas,
              (SELECT COUNT(*) FROM neighbourhoods) AS neighbourhoods`,
    );
    await client.query('COMMIT');

    const row = counts.rows[0];
    console.log(`✅ Locations ready: ${row?.states} states/FCT, ${row?.lgas} LGAs, ${row?.neighbourhoods} neighbourhood suggestions`);
    if (row?.lgas !== '774') console.warn('⚠️  Expected 774 LGAs. Check the dataset.');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error('❌ Location seed failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});