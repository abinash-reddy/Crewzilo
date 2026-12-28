/**
 * Preloaded into every test process (see the "test" script) before any module
 * reads configuration. Points the suite at the isolated test database and Redis
 * logical database, overriding any DATABASE_URL / REDIS_URL from the shell.
 *
 * Even without this file, src/config/env.ts refuses non-test targets inside the
 * Node test runner, so a mis-launched test fails instead of touching dev data.
 */
import { resolveTestDatabaseUrl, resolveTestRedisUrl } from '../src/config/databaseSafety.js'

process.env.NODE_ENV = 'test'
process.env.DATABASE_URL = resolveTestDatabaseUrl()
process.env.REDIS_URL = resolveTestRedisUrl()
process.env.AI_FALLBACK_PROVIDER = ''
process.env.AI_FALLBACK_MODEL = ''
process.env.AI_SECOND_FALLBACK_PROVIDER = ''
process.env.AI_SECOND_FALLBACK_MODEL = ''
// The developer's own Cardano address must not reach tests: with one, settling looks payments up on chain.
process.env.PLATFORM_CARDANO_ADDRESS = ''
process.env.CARDANO_ALLOW_SIMULATION = 'false'
