import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ClientBase } from 'pg'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export const MIGRATIONS_DIR = path.resolve(__dirname, '../../../infrastructure/database/migrations')

export interface MigrationLog {
  info(details: { file: string }, message: string): void
}

/**
 * Applies pending SQL migrations in filename order, each in its own transaction,
 * tracking applied files in `schema_migrations`. Returns the files applied now.
 */
export async function applyMigrations(client: ClientBase, log?: MigrationLog): Promise<string[]> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id SERIAL PRIMARY KEY,
      filename VARCHAR(255) UNIQUE NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `)

  const files = (await fs.readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort()
  const applied: string[] = []

  for (const file of files) {
    const existing = await client.query('SELECT 1 FROM schema_migrations WHERE filename = $1', [file])
    if ((existing.rowCount ?? 0) > 0) {
      log?.info({ file }, 'Migration already applied')
      continue
    }

    const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), 'utf8')
    try {
      await client.query('BEGIN')
      await client.query(sql)
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file])
      await client.query('COMMIT')
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined)
      throw err
    }
    applied.push(file)
    log?.info({ file }, 'Applied migration')
  }
  return applied
}
