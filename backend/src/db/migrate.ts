import { dbPool } from '../config/database.js'
import { logger } from '../config/logger.js'
import { applyMigrations } from './migrator.js'

/**
 * Lightweight PostgreSQL migration runner for the database in DATABASE_URL.
 * Tracks applied SQL files in `schema_migrations`.
 */
async function runMigrations(): Promise<void> {
  const client = await dbPool.connect()
  try {
    await applyMigrations(client, logger)
  } finally {
    client.release()
    await dbPool.end()
  }
}

runMigrations().catch((err) => {
  logger.error({ err }, 'Database migration failed')
  process.exit(1)
})
