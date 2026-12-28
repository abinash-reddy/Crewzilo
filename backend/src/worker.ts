/**
 * Execution worker process: `npm run worker` (dev) / `node dist/worker.js`.
 *
 * Runs separately from the API so long executions never block Express.
 * N loops (EXECUTION_WORKER_CONCURRENCY) each hold a blocking Redis
 * connection and BRPOP execution ids; the database claim decides what runs.
 * A reaper loop recovers lost queue messages and dead-worker leases.
 * SIGINT/SIGTERM: stop taking work, let in-flight runs finish (up to the
 * shutdown deadline), then cancel the rest — their leases make them
 * recoverable either way.
 */
import os from 'node:os'
import crypto from 'node:crypto'
import { dbPool } from './config/database.js'
import { env } from './config/env.js'
import { logger } from './config/logger.js'
import { ExecutionProcessor, reapOnce } from './modules/executions/executions.processor.js'
import { cancelChannel, closeProducer, createWorkerRedis, queueKey } from './modules/executions/executions.queue.js'

const SHUTDOWN_DEADLINE_MS = 30_000
const workerId = `${os.hostname()}:${process.pid}:${crypto.randomBytes(3).toString('hex')}`
const log = logger.child({ component: 'execution-worker', workerId })

let stopping = false
const processor = new ExecutionProcessor({ workerId })

async function consumeLoop(index: number): Promise<void> {
  const redis = createWorkerRedis(`af-exec-worker-${index}`)
  try {
    while (!stopping) {
      try {
        const popped = await redis.brpop(queueKey(), 2)
        if (!popped || stopping) {
          if (popped && stopping) await redis.rpush(queueKey(), popped[1]).catch(() => undefined)
          continue
        }
        await processor.process(popped[1])
      } catch (err) {
        if (stopping) break
        log.warn({ err: (err as Error).message, loop: index }, 'Worker loop error; backing off')
        await new Promise((r) => setTimeout(r, 1_000))
      }
    }
  } finally {
    redis.disconnect()
  }
}

async function reaperLoop(): Promise<void> {
  while (!stopping) {
    try {
      const result = await reapOnce()
      if (result.enqueued || result.recovered || result.purged) log.info(result, 'Reaper pass')
    } catch (err) {
      log.warn({ err: (err as Error).message }, 'Reaper pass failed')
    }
    await new Promise((r) => setTimeout(r, env.EXECUTION_REAPER_INTERVAL_MS))
  }
}

async function main(): Promise<void> {
  if (env.ENGINE_INTERNAL_TOKEN.length < 32) {
    log.error('ENGINE_INTERNAL_TOKEN is missing or shorter than 32 characters; the worker cannot call the engine')
    process.exit(1)
  }
  await dbPool.query('SELECT 1')

  const subscriber = createWorkerRedis('af-exec-cancel-sub')
  await subscriber.subscribe(cancelChannel())
  subscriber.on('message', (_channel, executionId: string) => processor.signalCancel(executionId))

  log.info(
    { concurrency: env.EXECUTION_WORKER_CONCURRENCY, queue: queueKey(), engine: env.AI_ENGINE_URL },
    'Execution worker started'
  )

  const loops = Array.from({ length: env.EXECUTION_WORKER_CONCURRENCY }, (_, i) => consumeLoop(i))
  const reaper = reaperLoop()

  const shutdown = async (signal: string) => {
    if (stopping) return
    stopping = true
    log.info({ signal, inFlight: processor.activeCount }, 'Worker shutting down; draining in-flight executions')
    const force = setTimeout(() => {
      log.warn('Shutdown deadline reached; cancelling remaining executions')
      processor.abortAll()
    }, SHUTDOWN_DEADLINE_MS)
    force.unref()
    await Promise.allSettled([...loops, reaper])
    clearTimeout(force)
    subscriber.disconnect()
    await closeProducer()
    await dbPool.end().catch(() => undefined)
    log.info('Worker stopped')
    process.exit(0)
  }
  process.on('SIGINT', () => void shutdown('SIGINT'))
  process.on('SIGTERM', () => void shutdown('SIGTERM'))
}

main().catch((err) => {
  log.fatal({ err: (err as Error).message }, 'Worker failed to start')
  process.exit(1)
})
