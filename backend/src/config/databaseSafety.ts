/**
 * Guards that keep automated tests away from development and production data.
 *
 * Rule: any process running under a test context (NODE_ENV=test, or a child of
 * the Node test runner, which sets NODE_TEST_CONTEXT) may only connect to a
 * PostgreSQL database whose name ends in `_test`. This holds even when the test
 * setup file was skipped (for example `npx tsx --test tests/x.test.ts`), because
 * the check runs where the pool is created, not in the setup file.
 */

export const DEFAULT_TEST_DATABASE_URL =
  'postgresql://agentforge:agentforge_dev@localhost:5432/agentforge_test'

/** Redis logical database 15 is reserved for tests; development uses 0. */
export const DEFAULT_TEST_REDIS_URL = 'redis://localhost:6379/15'

const TEST_DB_NAME = /^[a-z0-9_]+_test$/

export class UnsafeDatabaseTargetError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UnsafeDatabaseTargetError'
  }
}

/** Returns the database name from a postgres connection URL, or '' if absent. */
export function databaseNameFromUrl(url: string): string {
  try {
    return decodeURIComponent(new URL(url).pathname.replace(/^\//, ''))
  } catch {
    return ''
  }
}

export function isTestDatabaseName(name: string): boolean {
  return TEST_DB_NAME.test(name)
}

export function isTestContext(environment: NodeJS.ProcessEnv = process.env): boolean {
  return environment.NODE_ENV === 'test' || Boolean(environment.NODE_TEST_CONTEXT)
}

/**
 * Throws when a test context would connect to a non-test database.
 * Credentials are never included in the error message.
 */
export function assertSafeDatabaseTarget(
  url: string,
  environment: NodeJS.ProcessEnv = process.env
): void {
  if (!isTestContext(environment)) return
  const name = databaseNameFromUrl(url)
  if (!isTestDatabaseName(name)) {
    throw new UnsafeDatabaseTargetError(
      `Refusing to connect: tests may only use a database whose name ends in "_test" ` +
        `(got "${name || 'unknown'}"). Run tests with "npm test" or set TEST_DATABASE_URL.`
    )
  }
}

/** Logical Redis database index selected by a redis:// URL (0 when omitted, NaN if invalid). */
export function redisDbIndexFromUrl(url: string): number {
  try {
    const raw = new URL(url).pathname.replace(/^\//, '')
    return raw === '' ? 0 : Number(raw)
  } catch {
    return Number.NaN
  }
}

/** Throws when a test context would use the development Redis database (index 0). */
export function assertSafeRedisTarget(
  url: string,
  environment: NodeJS.ProcessEnv = process.env
): void {
  if (!isTestContext(environment)) return
  const db = redisDbIndexFromUrl(url)
  if (!Number.isInteger(db) || db === 0) {
    throw new UnsafeDatabaseTargetError(
      'Refusing to connect: tests must use a non-zero Redis logical database ' +
        '(for example redis://localhost:6379/15). Run tests with "npm test" or set TEST_REDIS_URL.'
    )
  }
}

/** The test database URL, validated. Used by test setup and the test-db bootstrap. */
export function resolveTestDatabaseUrl(environment: NodeJS.ProcessEnv = process.env): string {
  const url = environment.TEST_DATABASE_URL?.trim() || DEFAULT_TEST_DATABASE_URL
  const name = databaseNameFromUrl(url)
  if (!isTestDatabaseName(name)) {
    throw new UnsafeDatabaseTargetError(
      `TEST_DATABASE_URL must name a database ending in "_test" (got "${name || 'unknown'}").`
    )
  }
  return url
}

export function resolveTestRedisUrl(environment: NodeJS.ProcessEnv = process.env): string {
  const url = environment.TEST_REDIS_URL?.trim() || DEFAULT_TEST_REDIS_URL
  const db = redisDbIndexFromUrl(url)
  if (!Number.isInteger(db) || db === 0) {
    throw new UnsafeDatabaseTargetError(
      'TEST_REDIS_URL must select a non-zero Redis logical database (for example redis://localhost:6379/15).'
    )
  }
  return url
}
