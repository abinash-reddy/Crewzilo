import { env } from '../config/env.js'
import { logger } from '../config/logger.js'

export interface AiEngineHealth {
  status: 'connected' | 'unavailable'
  service?: string
  version?: string
}

/**
 * HTTP client for communicating with the isolated Python FastAPI AI Engine.
 */
export class AiEngineClientService {
  private readonly baseUrl: string

  constructor(baseUrl = env.AI_ENGINE_URL) {
    this.baseUrl = baseUrl.replace(/\/$/, '')
  }

  public async checkHealth(): Promise<AiEngineHealth> {
    try {
      const response = await fetch(`${this.baseUrl}/health`, {
        signal: AbortSignal.timeout(2_000),
      })
      if (!response.ok) {
        return { status: 'unavailable' }
      }
      const data = (await response.json()) as { service?: string; version?: string }
      return {
        status: 'connected',
        service: data.service,
        version: data.version,
      }
    } catch (err) {
      logger.debug({ err }, 'AI Engine health check unavailable')
      return { status: 'unavailable' }
    }
  }
}

export const aiEngineClient = new AiEngineClientService()
