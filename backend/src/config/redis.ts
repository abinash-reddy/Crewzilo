import { Redis } from 'ioredis'
import { env } from './env.js'
import { logger } from './logger.js'

export const redisClient = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 1,
  connectTimeout: 2_000,
  retryStrategy: () => null,
})

redisClient.on('error', (err) => {
  logger.debug({ err: err.message }, 'Redis client connection notice')
})

/**
 * Checks Redis connectivity safely for health endpoints.
 */
export async function checkRedisHealth(): Promise<{
  status: 'connected' | 'unavailable'
  latencyMs?: number
}> {
  const start = Date.now()
  try {
    if (redisClient.status === 'wait') {
      await redisClient.connect()
    }
    const pong = await redisClient.ping()
    return pong === 'PONG'
      ? { status: 'connected', latencyMs: Date.now() - start }
      : { status: 'unavailable' }
  } catch {
    return { status: 'unavailable' }
  }
}
