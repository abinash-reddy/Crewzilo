/**
 * Creates (if missing) and migrates the isolated test database.
 *
 * Safe by construction: the target comes from TEST_DATABASE_URL (default
 * `agentforge_test`) and must end in `_test`. It never drops, truncates or seeds.
 * Does not import the shared pool, so it cannot touch DATABASE_URL.
 */
import pg from 'pg'
import { databaseNameFromUrl, resolveTestDatabaseUrl } from '../config/databaseSafety.js'
import { applyMigrations } from './migrator.js'

async function main(): Promise<void> {
  const testUrl = resolveTestDatabaseUrl()
  // resolveTestDatabaseUrl guarantees the name ends in "_test", so it can never
  // be the development (agentforge_db) or a production database.
  const testDb = databaseNameFromUrl(testUrl)

  // Connect to the server's maintenance database to create the test database.
  const adminUrl = new URL(testUrl)
  adminUrl.pathname = '/postgres'
  const admin = new pg.Client({ connectionString: adminUrl.toString() })
  await admin.connect()
  try {
    const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [testDb])
    if (exists.rowCount === 0) {
      // Name is validated by resolveTestDatabaseUrl (^[a-z0-9_]+_test$), so quoting is safe.
      await admin.query(`CREATE DATABASE "${testDb}"`)
      console.log(`[test-db] created database ${testDb}`)
    }
  } finally {
    await admin.end()
  }

  const client = new pg.Client({ connectionString: testUrl })
  await client.connect()
  try {
    const applied = await applyMigrations(client)
    console.log(
      `[test-db] ${testDb} ready (${applied.length ? `applied ${applied.join(', ')}` : 'migrations up to date'})`
    )
  } finally {
    await client.end()
  }
}

/** Human-readable cause without the connection URL (which may contain credentials). */
function describeError(err: unknown): string {
  if (err instanceof AggregateError && err.errors.length > 0) {
    return [...new Set(err.errors.map(describeError))].join('; ')
  }
  if (err instanceof Error) {
    const code = (err as NodeJS.ErrnoException).code
    if (code === 'ECONNREFUSED') return 'PostgreSQL refused the connection (is the database container running?)'
    return err.message || code || err.name
  }
  return 'unknown error'
}

main().catch((err: unknown) => {
  console.error('[test-db] setup failed:', describeError(err))
  process.exit(1)
})
