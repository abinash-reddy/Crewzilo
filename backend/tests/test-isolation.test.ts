import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import {
  assertSafeDatabaseTarget,
  assertSafeRedisTarget,
  databaseNameFromUrl,
  resolveTestDatabaseUrl,
  resolveTestRedisUrl,
  UnsafeDatabaseTargetError,
} from '../src/config/databaseSafety.js'

const { dbPool } = await import('../src/config/database.js')
const { redisClient } = await import('../src/config/redis.js')

after(async () => {
  await dbPool.end()
  redisClient.disconnect()
})

test('the suite is connected to the isolated test database, not development', async () => {
  const { rows } = await dbPool.query<{ db: string }>('SELECT current_database() AS db')
  assert.match(rows[0].db, /_test$/)
  assert.notEqual(rows[0].db, 'agentforge_db')
})

test('the suite uses a non-zero Redis logical database', async () => {
  await redisClient.connect().catch(() => undefined)
  const db = (redisClient.options as { db?: number }).db ?? 0
  assert.ok(db > 0, `expected a non-zero Redis db, got ${db}`)
})

test('test contexts refuse development and production database names', () => {
  const testEnv = { NODE_ENV: 'test' } as NodeJS.ProcessEnv
  const runnerEnv = { NODE_ENV: 'development', NODE_TEST_CONTEXT: 'child-v8' } as NodeJS.ProcessEnv
  for (const url of [
    'postgresql://u:p@localhost:5432/agentforge_db',
    'postgresql://u:p@db.internal:5432/agentforge_prod',
    'postgresql://u:p@localhost:5432/agentforge_test_backup',
    'postgresql://u:p@localhost:5432/',
    'not a url',
  ]) {
    assert.throws(() => assertSafeDatabaseTarget(url, testEnv), UnsafeDatabaseTargetError, url)
    assert.throws(() => assertSafeDatabaseTarget(url, runnerEnv), UnsafeDatabaseTargetError, url)
  }
  assert.doesNotThrow(() =>
    assertSafeDatabaseTarget('postgresql://u:p@localhost:5432/agentforge_test', testEnv)
  )
})

test('the guard does not interfere outside test contexts', () => {
  const devEnv = { NODE_ENV: 'development' } as NodeJS.ProcessEnv
  assert.doesNotThrow(() => assertSafeDatabaseTarget('postgresql://u:p@localhost/agentforge_db', devEnv))
  assert.doesNotThrow(() => assertSafeRedisTarget('redis://localhost:6379', devEnv))
})

test('test contexts refuse Redis logical database 0', () => {
  const testEnv = { NODE_ENV: 'test' } as NodeJS.ProcessEnv
  assert.throws(() => assertSafeRedisTarget('redis://localhost:6379', testEnv), UnsafeDatabaseTargetError)
  assert.throws(() => assertSafeRedisTarget('redis://localhost:6379/0', testEnv), UnsafeDatabaseTargetError)
  assert.doesNotThrow(() => assertSafeRedisTarget('redis://localhost:6379/15', testEnv))
})

test('TEST_DATABASE_URL / TEST_REDIS_URL overrides are validated', () => {
  assert.throws(
    () => resolveTestDatabaseUrl({ TEST_DATABASE_URL: 'postgresql://u:p@h/agentforge_db' } as NodeJS.ProcessEnv),
    UnsafeDatabaseTargetError
  )
  assert.equal(
    databaseNameFromUrl(resolveTestDatabaseUrl({} as NodeJS.ProcessEnv)),
    'agentforge_test'
  )
  assert.throws(
    () => resolveTestRedisUrl({ TEST_REDIS_URL: 'redis://localhost:6379/0' } as NodeJS.ProcessEnv),
    UnsafeDatabaseTargetError
  )
})

test('error messages never include connection credentials', () => {
  try {
    assertSafeDatabaseTarget('postgresql://admin:s3cret-pass@localhost/agentforge_db', { NODE_ENV: 'test' } as NodeJS.ProcessEnv)
    assert.fail('expected a refusal')
  } catch (err) {
    assert.ok(err instanceof UnsafeDatabaseTargetError)
    assert.ok(!err.message.includes('s3cret-pass'))
    assert.ok(!err.message.includes('admin'))
  }
})
