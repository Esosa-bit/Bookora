import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { Pool } from 'pg';
import { env } from '../config/env';

const MIGRATIONS_DIR = path.resolve(__dirname, '../../migrations');
const MIGRATION_LOCK_ID = 727_274_001; // arbitrary constant shared by all runners
const FILE_PATTERN = /^\d{3}_[a-z0-9_]+\.sql$/;

async function applyMigration(pool: Pool, fileName: string): Promise<boolean> {
  const sql = await fs.readFile(path.join(MIGRATIONS_DIR, fileName), 'utf8');
  const checksum = crypto.createHash('sha256').update(sql).digest('hex');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Transaction-scoped lock: released automatically on COMMIT/ROLLBACK.
    await client.query('SELECT pg_advisory_xact_lock($1)', [MIGRATION_LOCK_ID]);

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id          SERIAL PRIMARY KEY,
        name        TEXT NOT NULL UNIQUE,
        checksum    TEXT NOT NULL,
        applied_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const existing = await client.query<{ checksum: string }>(
      'SELECT checksum FROM schema_migrations WHERE name = $1',
      [fileName],
    );

    const row = existing.rows[0];
    if (row) {
      if (row.checksum !== checksum) {
        throw new Error(
          `Migration ${fileName} was modified after being applied. Create a new migration instead.`,
        );
      }
      await client.query('COMMIT');
      return false;
    }

    await client.query(sql);
    await client.query('INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)', [
      fileName,
      checksum,
    ]);
    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function main(): Promise<void> {
  // Prefer the direct (unpooled) connection for migrations.
  const pool = new Pool({ connectionString: env.DATABASE_URL_DIRECT ?? env.DATABASE_URL, max: 1 });

  try {
    const files = (await fs.readdir(MIGRATIONS_DIR)).filter((f) => FILE_PATTERN.test(f)).sort();

    if (files.length === 0) {
      console.log('No migration files found.');
      return;
    }

    let appliedCount = 0;
    for (const file of files) {
      const applied = await applyMigration(pool, file);
      console.log(applied ? `✅ Applied  ${file}` : `⏭  Skipped  ${file} (already applied)`);
      if (applied) appliedCount += 1;
    }
    console.log(`\nDone. ${appliedCount} new migration(s) applied.`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error('❌ Migration failed. The failing migration was rolled back.');
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});