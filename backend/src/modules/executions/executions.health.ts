import { env } from '../../config/env.js'
import { executionsRepository } from './executions.repository.js'
import { queueDepth } from './executions.queue.js'

export type QueueHealthStatus = 'up' | 'degraded' | 'down'

export interface QueueHealth {
  status: QueueHealthStatus
  /** Plain-language explanation when the status is not `up`. */
  reason: string | null
  redisDepth: number | null
  queued: number
  dueQueued: number
  pending: number
  running: number
  liveLeases: number
  expiredLeases: number
  oldestDueQueuedSeconds: number | null
  stallThresholdSeconds: number
}

/**
 * Execution queue health, derived from PostgreSQL (source of truth) and the
 * Redis list. Aggregate numbers only. Rules:
 *   down      Redis cannot be reached (nothing can be enqueued or consumed).
 *   degraded  due runs have waited longer than the stall threshold while no
 *             worker holds a live lease (no worker is consuming), or leases
 *             have expired and wait for the reaper (a worker probably died).
 */
export async function getQueueHealth(): Promise<QueueHealth> {
  const [stats, redisDepth] = await Promise.all([executionsRepository.queueStats(), queueDepth()])
  const stallThresholdSeconds = Math.round(env.EXEC_QUEUE_STALL_MS / 1000)
  let status: QueueHealthStatus = 'up'
  let reason: string | null = null

  if (redisDepth === null) {
    status = 'down'
    reason = 'Redis is unreachable, so runs cannot be queued or picked up.'
  } else if (
    stats.dueQueued > 0 &&
    stats.liveLeases === 0 &&
    (stats.oldestDueQueuedSeconds ?? 0) > stallThresholdSeconds
  ) {
    status = 'degraded'
    reason = `Runs have waited more than ${stallThresholdSeconds} s and no worker is processing any. Check that the worker is running.`
  } else if (stats.expiredLeases > 0) {
    status = 'degraded'
    reason = 'Some runs lost their worker lease and are waiting for recovery. A worker may have stopped.'
  }

  return { status, reason, redisDepth, ...stats, stallThresholdSeconds }
}
