import { Redis } from 'ioredis'
import { env } from '../../config/env.js'
import { logger } from '../../config/logger.js'
import { closeStream } from './executions.stream.js'

/**
 * Redis carries execution IDs only. PostgreSQL is the source of truth: a
 * message is a hint that a row may be ready, and the worker's atomic claim
 * decides whether it actually runs. Lost messages are re-enqueued by the
 * reaper, duplicates claim nothing.
 *
 *   <key>          LIST  of execution ids (LPUSH by the API, BRPOP by workers)
 *   <key>:cancel   PUB/SUB channel carrying ids whose cancel was requested
 */
export const queueKey = () => env.EXECUTION_QUEUE_KEY
export const cancelChannel = () => `${env.EXECUTION_QUEUE_KEY}:cancel`

/** Resilient connection for long-lived worker use (reconnects with backoff). */
export function createWorkerRedis(name: string): Redis {
  const client = new Redis(env.REDIS_URL, {
    connectionName: name,
    maxRetriesPerRequest: null,
    enableOfflineQueue: true,
    retryStrategy: (times) => Math.min(times * 250, 5_000),
  })
  client.on('error', (err) => logger.warn({ err: err.message, name }, 'Redis connection error (retrying)'))
  return client
}

let producer: Redis | null = null

/**
 * API-side producer. Fails fast (the HTTP handler must not hang on Redis):
 * the execution row is already committed as `queued`, so a failed push only
 * delays it until the reaper re-enqueues it.
 */
function getProducer(): Redis {
  if (!producer) {
    producer = new Redis(env.REDIS_URL, {
      connectionName: 'af-exec-producer',
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      connectTimeout: 2_000,
      retryStrategy: (times) => (times > 3 ? null : times * 200),
    })
    producer.on('error', (err) => logger.debug({ err: err.message }, 'Execution producer Redis notice'))
  }
  return producer
}

async function ensureConnected(client: Redis): Promise<void> {
  if (client.status === 'wait' || client.status === 'end') await client.connect()
}

export async function enqueue(executionId: string): Promise<boolean> {
  try {
    const client = getProducer()
    await ensureConnected(client)
    await client.lpush(queueKey(), executionId)
    return true
  } catch (err) {
    logger.warn({ err: (err as Error).message, executionId }, 'Enqueue failed; reaper will re-enqueue')
    return false
  }
}

/** Number of ids waiting in the Redis list, or null when Redis cannot be reached. */
export async function queueDepth(): Promise<number | null> {
  try {
    const client = getProducer()
    await ensureConnected(client)
    return await client.llen(queueKey())
  } catch {
    return null
  }
}

export async function publishCancel(executionId: string): Promise<void> {
  try {
    const client = getProducer()
    await ensureConnected(client)
    await client.publish(cancelChannel(), executionId)
  } catch (err) {
    // The worker also polls the database for cancel requests.
    logger.warn({ err: (err as Error).message, executionId }, 'Cancel publish failed; worker will see it by polling')
  }
}

export async function closeProducer(): Promise<void> {
  await closeStream()
  if (producer) {
    await producer.quit().catch(() => undefined)
    producer = null
  }
}
