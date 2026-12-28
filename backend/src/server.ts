import { createApp } from './app.js'
import { checkDatabaseHealth, dbPool } from './config/database.js'
import { env } from './config/env.js'
import { logger } from './config/logger.js'
import { checkRedisHealth, redisClient } from './config/redis.js'
import { closeProducer } from './modules/executions/executions.queue.js'

async function startServer(): Promise<void> {
  const app = createApp()

  const [dbHealth, redisHealth] = await Promise.all([
    checkDatabaseHealth(),
    checkRedisHealth(),
  ])

  logger.info(
    {
      database: dbHealth.status,
      redis: redisHealth.status,
      aiEngineUrl: env.AI_ENGINE_URL,
    },
    'Dependency preflight check completed'
  )

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'AgentForge backend API listening')
  })

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down AgentForge backend...')
    server.close(async () => {
      await dbPool.end().catch(() => undefined)
      await redisClient.quit().catch(() => undefined)
      await closeProducer()
      process.exit(0)
    })
  }

  process.on('SIGINT', () => void shutdown('SIGINT'))
  process.on('SIGTERM', () => void shutdown('SIGTERM'))
}

void startServer()
