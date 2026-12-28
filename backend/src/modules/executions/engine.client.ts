import { env } from '../../config/env.js'

/**
 * Worker -> AI engine HTTP client. Every call carries the shared internal
 * token; the engine refuses requests without it. The engine answers a start
 * request with an NDJSON stream of execution events.
 */

export interface EngineEvent {
  seq: number
  at: string
  type: 'execution_started' | 'step_started' | 'step_finished' | 'log' | 'result' | 'error' | 'delta' | 'model_call'
  [key: string]: unknown
}

export class EngineCallError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    /** True only when the engine certainly did NOT start the execution. */
    public readonly retryable: boolean,
    public readonly status?: number
  ) {
    super(message)
  }
}

export interface EngineCatalogModel {
  id: string
  displayName: string | null
  contextWindow: number | null
  maxOutputTokens: number | null
  textGeneration: boolean | null
  streaming: boolean | null
}

export interface EngineCatalogProvider {
  label: string
  configured: boolean
  keyStatus: 'valid' | 'invalid' | 'error' | 'unreachable' | 'not_configured'
  keyError: string | null
  checkedAt: string | null
  models: EngineCatalogModel[]
  lastCall: { at: string; status: string; errorCode: string | null; model: string } | null
}

export interface EngineCatalog {
  providerMode: 'live' | 'mock'
  providers: Record<string, EngineCatalogProvider>
}

export interface CredentialCheck {
  provider: string
  valid: boolean
  keyStatus: 'valid' | 'invalid' | 'error' | 'unreachable'
  errorCode: string | null
  modelCount: number
}

export interface EngineStart {
  events: AsyncGenerator<EngineEvent>
}

export class EngineClient {
  constructor(
    private readonly baseUrl = env.AI_ENGINE_URL,
    private readonly token = env.ENGINE_INTERNAL_TOKEN
  ) {}

  get configured(): boolean {
    return this.token.length >= 32
  }

  private url(path: string) {
    return `${this.baseUrl.replace(/\/$/, '')}${path}`
  }

  private headers(): Record<string, string> {
    return { 'X-Engine-Token': this.token, 'Content-Type': 'application/json' }
  }

  public async start(payload: unknown, signal: AbortSignal): Promise<EngineStart> {
    if (!this.configured) {
      throw new EngineCallError('ENGINE_NOT_CONFIGURED', 'Execution engine token is not configured on the server', false)
    }
    let res: Response
    try {
      res = await fetch(this.url('/internal/v1/executions'), {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify(payload),
        signal,
      })
    } catch (err) {
      if (signal.aborted) throw err
      // Connection refused / DNS / reset before a response: never started.
      throw new EngineCallError('ENGINE_UNAVAILABLE', 'The execution engine is unreachable', true)
    }

    if (!res.ok || !res.body) {
      const body = (await res.json().catch(() => null)) as
        | { error?: { code?: string; message?: string }; detail?: { code?: string; message?: string } }
        | null
      const info = body?.error ?? body?.detail ?? {}
      const code = typeof info.code === 'string' ? info.code.slice(0, 64) : `ENGINE_HTTP_${res.status}`
      const message = typeof info.message === 'string' ? info.message.slice(0, 500) : 'The execution engine rejected the request'
      const retryable = code === 'ENGINE_BUSY' || res.status === 502 || res.status === 504
      throw new EngineCallError(code, message, retryable, res.status)
    }

    return { events: readNdjson(res.body, signal) }
  }

  public async cancel(executionId: string): Promise<boolean> {
    if (!this.configured) return false
    try {
      const res = await fetch(this.url(`/internal/v1/executions/${encodeURIComponent(executionId)}/cancel`), {
        method: 'POST',
        headers: this.headers(),
        signal: AbortSignal.timeout(3_000),
      })
      if (!res.ok) return false
      const body = (await res.json()) as { signalled?: boolean }
      return body.signalled === true
    } catch {
      return false
    }
  }

  /**
   * Server-managed provider status and live model lists (engine caches them for
   * 10 minutes). Contains no secrets. Null when the engine is unreachable.
   */
  public async catalog(refresh = false, timeoutMs = refresh ? 45_000 : 20_000): Promise<EngineCatalog | null> {
    if (!this.configured) return null
    try {
      const res = await fetch(this.url(`/internal/v1/catalog${refresh ? '?refresh=true' : ''}`), {
        headers: this.headers(),
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (!res.ok) return null
      return (await res.json()) as EngineCatalog
    } catch {
      return null
    }
  }

  /**
   * Checks a user-managed key by listing the provider's models (not billable).
   * The key travels only over the internal channel and is never echoed back.
   */
  public async validateCredential(provider: string, apiKey: string): Promise<CredentialCheck | null> {
    if (!this.configured) return null
    try {
      const res = await fetch(this.url('/internal/v1/credentials/validate'), {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ provider, apiKey }),
        signal: AbortSignal.timeout(20_000),
      })
      if (!res.ok) return null
      return (await res.json()) as CredentialCheck
    } catch {
      return null
    }
  }

  /** Public capability summary (booleans and limits only). */
  public async capabilities(): Promise<Record<string, unknown> | null> {
    if (!this.configured) return null
    try {
      const res = await fetch(this.url('/internal/v1/capabilities'), {
        headers: this.headers(),
        signal: AbortSignal.timeout(2_000),
      })
      if (!res.ok) return null
      return (await res.json()) as Record<string, unknown>
    } catch {
      return null
    }
  }
}

const MAX_LINE = 2_000_000

async function* readNdjson(body: ReadableStream<Uint8Array>, signal: AbortSignal): AsyncGenerator<EngineEvent> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      if (signal.aborted) return
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      if (buffer.length > MAX_LINE && !buffer.includes('\n')) {
        throw new EngineCallError('ENGINE_PROTOCOL_ERROR', 'Engine event exceeded the size limit', false)
      }
      let nl: number
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).trim()
        buffer = buffer.slice(nl + 1)
        if (!line) continue
        yield parseEvent(line)
      }
    }
    const rest = (buffer + decoder.decode()).trim()
    if (rest) yield parseEvent(rest)
  } finally {
    reader.cancel().catch(() => undefined)
  }
}

function parseEvent(line: string): EngineEvent {
  let event: unknown
  try {
    event = JSON.parse(line)
  } catch {
    throw new EngineCallError('ENGINE_PROTOCOL_ERROR', 'Engine sent malformed event data', false)
  }
  if (!event || typeof event !== 'object' || typeof (event as EngineEvent).type !== 'string') {
    throw new EngineCallError('ENGINE_PROTOCOL_ERROR', 'Engine sent an event without a type', false)
  }
  return event as EngineEvent
}
