import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { pinoHttp } from 'pino-http'
import { env } from './config/env.js'
import { logger } from './config/logger.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import { apiRateLimiter } from './middleware/rateLimiter.js'
import { getPublicJwks } from './modules/c402/receipts.service.js'
import { v1Router } from './routes/v1/index.js'

export function createApp() {
  const app = express()

  app.set('trust proxy', env.TRUST_PROXY_HOPS)
  app.use(helmet())
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    })
  )
  app.use(express.json({ limit: '1mb' }))
  app.use(cookieParser())
  app.use(
    pinoHttp({
      logger,
      autoLogging: env.NODE_ENV !== 'test',
    })
  )
  app.use('/api', apiRateLimiter)

  app.get('/', (_req, res) => {
    res.json({
      service: 'agentforge-backend',
      status: 'running',
      apiBase: '/api/v1',
    })
  })

  app.get('/.well-known/agentforge-receipts.json', (_req, res) => {
    res.json(getPublicJwks())
  })

  app.use('/api/v1', v1Router)

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
