import { dbPool, withTransaction } from '../config/database.js'
import { logger } from '../config/logger.js'

/**
 * AG-3: Removes stale test fixtures (e.g. agents with hex run suffix 41b75b
 * or owners named "Exec ...") from the dev database. Safe to re-run.
 */
async function cleanup() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run test fixture cleanup in production.')
  }

  const result = await withTransaction(async (client) => {
    // 1. Delete executions belonging to test fixture agents/users
    const testAgentsRes = await client.query<{ id: string }>(
      `SELECT a.id FROM agents a
       LEFT JOIN users u ON u.id = a.owner_id
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE a.is_test = TRUE
          OR a.name ~ '^(Quota|Published|Prov|Secret|Run|Idem|Draft|Team|Arch) [0-9a-f]{6}$'
          OR a.name LIKE '%41b75b%'
          OR p.full_name LIKE 'Exec %'`
    )
    const ids = testAgentsRes.rows.map((r) => r.id)
    if (ids.length === 0) return { deletedAgents: 0 }

    await client.query('DELETE FROM execution_model_calls WHERE execution_id IN (SELECT id FROM executions WHERE agent_id = ANY($1::uuid[]))', [ids])
    await client.query('DELETE FROM executions WHERE agent_id = ANY($1::uuid[])', [ids])
    await client.query('DELETE FROM revenue_records WHERE agent_id = ANY($1::uuid[])', [ids])
    await client.query('DELETE FROM agent_favorites WHERE agent_id = ANY($1::uuid[])', [ids])
    await client.query('DELETE FROM agent_reviews WHERE agent_id = ANY($1::uuid[])', [ids])
    await client.query('DELETE FROM agents WHERE id = ANY($1::uuid[])', [ids])
    return { deletedAgents: ids.length }
  })

  logger.info(result, 'Test fixture cleanup finished')
  await dbPool.end()
}

cleanup().catch(async (err) => {
  logger.error({ err }, 'Test fixture cleanup failed')
  await dbPool.end().catch(() => undefined)
  process.exit(1)
})
