/**
 * READ-ONLY data audit: classifies users and agents in the configured database
 * (DATABASE_URL) as seed examples, suspected test fixtures, or genuine records,
 * and reports marketplace integrity problems. It runs inside a READ ONLY
 * transaction, so it cannot modify anything.
 *
 *   npm run db:audit            (development database)
 *
 * Classification rules (see docs/DEV_DATA_AUDIT.md):
 *   seed_example  id in the dev seed range 00000000-0000-4000-8000-*
 *   test_fixture  owner email at the reserved example.invalid domain and not seed
 *   genuine       everything else
 */
import { dbPool } from '../config/database.js'

const SEED_ID = "id::text LIKE '00000000-0000-4000-8000-%'"

async function main(): Promise<void> {
  const client = await dbPool.connect()
  try {
    await client.query('BEGIN TRANSACTION READ ONLY')
    const db = (await client.query<{ db: string }>('SELECT current_database() AS db')).rows[0].db

    const users = await client.query<{ origin: string; n: string }>(`
      SELECT CASE WHEN ${SEED_ID} THEN 'seed_example'
                  WHEN email LIKE '%@example.invalid' THEN 'test_fixture'
                  ELSE 'genuine' END AS origin, count(*)::text AS n
        FROM users GROUP BY 1 ORDER BY 1`)

    const agents = await client.query<{
      id: string; name: string; status: string; visibility: string; origin: string
      has_published_version: boolean; created_at: string
    }>(`
      SELECT a.id, a.name, a.status, a.visibility,
             CASE WHEN a.${SEED_ID} THEN 'seed_example'
                  WHEN u.email LIKE '%@example.invalid' THEN 'test_fixture'
                  ELSE 'genuine' END AS origin,
             a.current_published_version_id IS NOT NULL AS has_published_version,
             to_char(a.created_at, 'YYYY-MM-DD HH24:MI:SS') AS created_at
        FROM agents a JOIN users u ON u.id = a.owner_id
       ORDER BY origin, a.created_at`)

    console.log(`Data audit of database "${db}" (read-only)\n`)
    console.log('Users by origin:')
    for (const r of users.rows) console.log(`  ${r.origin.padEnd(13)} ${r.n}`)

    console.log('\nAgents:')
    for (const a of agents.rows) {
      console.log(
        `  ${a.origin.padEnd(13)} ${a.status.padEnd(9)} ${a.visibility.padEnd(8)} ${a.id}  ${a.name}  (${a.created_at})`
      )
    }

    const issues: string[] = []
    for (const a of agents.rows) {
      if (a.origin === 'test_fixture' && a.status === 'published' && a.visibility === 'public') {
        issues.push(`test fixture is publicly listed in the marketplace: ${a.name} (${a.id})`)
      }
      if (a.status === 'published' && !a.has_published_version) {
        issues.push(`published without a published version (cannot run): ${a.name} (${a.id})`)
      }
    }
    console.log(`\nIntegrity issues: ${issues.length}`)
    for (const i of issues) console.log(`  - ${i}`)
    await client.query('ROLLBACK')
  } finally {
    client.release()
    await dbPool.end()
  }
}

main().catch((err: unknown) => {
  console.error('[db:audit] failed:', err instanceof Error ? err.message || err.name : 'unknown error')
  process.exit(1)
})
