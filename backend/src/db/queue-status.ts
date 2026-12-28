/**
 * Operator command: prints execution queue health with aggregate counts.
 * Read-only. Run from backend/:  npm run queue:status
 * Exit code 0 = up, 1 = degraded, 2 = down (usable from a cron or probe).
 */
import { dbPool } from '../config/database.js'
import { getQueueHealth } from '../modules/executions/executions.health.js'
import { closeProducer } from '../modules/executions/executions.queue.js'

async function main() {
  const health = await getQueueHealth()
  console.log(JSON.stringify(health, null, 2))
  process.exitCode = health.status === 'up' ? 0 : health.status === 'degraded' ? 1 : 2
}

main()
  .catch((err: unknown) => {
    console.error('Queue status failed:', err instanceof Error ? err.message : err)
    process.exitCode = 2
  })
  .finally(async () => {
    await closeProducer()
    await dbPool.end()
  })
