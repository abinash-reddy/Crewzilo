import { Pool, type PoolClient } from 'pg'
import { env } from './env.js'
import { logger } from './logger.js'

export const dbPool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: env.DB_CONNECT_TIMEOUT_MS,
})

dbPool.on('error', (err) => {
  logger.error({ err }, 'Unexpected PostgreSQL pool error')
})

/**
 * Executes a callback inside a PostgreSQL transaction with automatic rollback on error.
 */
export async function withTransaction<T>(
  work: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await dbPool.connect()
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined)
    throw err
  } finally {
    client.release()
  }
}

/**
 * Checks PostgreSQL connectivity without throwing on unreachable dev instance.
 */
export async function checkDatabaseHealth(): Promise<{
  status: 'connected' | 'unavailable'
  latencyMs?: number
}> {
  const start = Date.now()
  try {
    await dbPool.query('SELECT 1')
    return { status: 'connected', latencyMs: Date.now() - start }
  } catch {
    return { status: 'unavailable' }
  }
}
