import crypto from 'node:crypto'
import { dbPool } from '../../config/database.js'
import { env } from '../../config/env.js'
import { logger } from '../../config/logger.js'
import { notificationService } from '../../services/notification.service.js'
import { settleQuietly, sweepRunPayments } from './executions.billing.js'
import { redactDeep, redactText } from '../agents/agents.sanitize.js'
import { isProvider, type AiProvider } from '../ai/ai.registry.js'
import { aiRepository } from '../ai/ai.repository.js'
import { aiService } from '../ai/ai.service.js'
import { ALLOWED_ARTIFACT_TYPES, artifactStorage, safeFilename, type ArtifactStorage } from './artifacts.storage.js'
import { EngineCallError, EngineClient, type EngineEvent } from './engine.client.js'
import { enqueue } from './executions.queue.js'
import { publishStreamEvent } from './executions.stream.js'
import { executionsRepository as repo, type FinishUpdate } from './executions.repository.js'
import type { ExecutionRow } from './executions.types.js'

/**
 * Executes one claimed execution against the AI engine and records the
 * outcome. Everything here is safe under duplicate delivery and worker
 * crashes:
 *   - claim()   only one worker moves a row queued -> pending;
 *   - finish()  only one actor moves a row to a terminal state;
 *   - steps/logs are written idempotently (unique step index / log seq);
 *   - a lease (heartbeat) lets the reaper recover rows of a dead worker.
 */

export interface ProcessorOptions {
  workerId: string
  engine?: EngineClient
  storage?: ArtifactStorage
  leaseMs?: number
  graceMs?: number
  /** Poll interval for cancel requests (pub/sub also wakes the worker). */
  cancelPollMs?: number
}

type Outcome = FinishUpdate & { metrics?: Record<string, unknown>; provider?: Record<string, unknown> }

const LEVELS = new Set(['DEBUG', 'INFO', 'WARN', 'ERROR'])
const STEP_STATUSES = new Set(['completed', 'failed', 'cancelled', 'timed_out', 'skipped'])
const TERMINAL_EVENT_STATUSES = new Set(['failed', 'cancelled', 'timed_out'])

const fallbackReason = (v: unknown): string | null => {
  const reason = (v as { reason?: unknown } | null)?.reason
  return typeof reason === 'string' ? reason.slice(0, 64) : null
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : null)

export class ExecutionProcessor {
  private readonly engine: EngineClient
  private readonly storage: ArtifactStorage
  private readonly leaseMs: number
  private readonly graceMs: number
  private readonly cancelPollMs: number
  /** Running executions on this worker -> cancel hook. */
  private readonly active = new Map<string, () => void>()

  constructor(private readonly opts: ProcessorOptions) {
    this.engine = opts.engine ?? new EngineClient()
    this.storage = opts.storage ?? artifactStorage
    this.leaseMs = opts.leaseMs ?? env.EXECUTION_LEASE_MS
    this.graceMs = opts.graceMs ?? env.EXECUTION_ENGINE_GRACE_MS
    this.cancelPollMs = opts.cancelPollMs ?? 1_000
  }

  get activeCount(): number {
    return this.active.size
  }

  /** Called from the cancel pub/sub channel. */
  public signalCancel(executionId: string): void {
    this.active.get(executionId)?.()
  }

  /** Cancels every in-flight run (graceful shutdown deadline reached). */
  public abortAll(): void {
    for (const stop of this.active.values()) stop()
  }

  /** Claims and runs one execution. Returns false if nothing was claimed. */
  public async process(executionId: string): Promise<boolean> {
    const row = await repo.claim(executionId, this.opts.workerId, this.leaseMs)
    if (!row) return false
    const log = logger.child({ executionId, workerId: this.opts.workerId, attempt: row.attempts })
    log.info('Execution claimed')
    try {
      await this.run(row, log)
    } catch (err) {
      log.error({ err: (err as Error).message }, 'Execution processing error')
      await this.finalize(row, {
        status: 'failed',
        errorCode: 'WORKER_ERROR',
        errorMessage: 'The worker hit an internal error while running this execution',
      }).catch(() => undefined)
    }
    return true
  }

  /**
   * Engine payload. The runner's own provider keys (if saved) are decrypted
   * here, at dispatch time, and sent only over the internal channel; they are
   * never written to run_config, logs or the database.
   */
  private async payload(row: ExecutionRow) {
    const cfg = row.run_config
    const routing = cfg.routing
    let credentials: Partial<Record<AiProvider, string>> = {}
    if (routing) {
      const providers = [routing.provider, routing.fallback?.provider, routing.secondFallback?.provider].filter(isProvider)
      credentials = await aiService.runCredentials(row.user_id, providers).catch(() => ({}))
    }
    return {
      executionId: row.id,
      executionType: 'agent_chat',
      agent: cfg.agent,
      version: cfg.version,
      tools: cfg.tools,
      input: row.input,
      limits: row.limits,
      ...(routing
        ? {
            routing: {
              provider: routing.provider,
              model: routing.model,
              fallback: routing.fallback,
              ...(routing.secondFallback ? { secondFallback: routing.secondFallback } : {}),
              stream: routing.stream,
            },
          }
        : {}),
      ...(Object.keys(credentials).length ? { credentials } : {}),
    }
  }

  private async run(row: ExecutionRow, log: typeof logger): Promise<void> {
    const workerId = this.opts.workerId
    const controller = new AbortController()
    let cancelRequested = false
    let engineStarted = false
    let lostLease = false
    let deadlineHit = false

    const requestCancel = () => {
      if (cancelRequested) return
      cancelRequested = true
      log.info('Cancel requested; signalling engine')
      void this.systemLog(row.id, 'WARN', 'cancel_requested', 'Cancellation requested')
      if (!engineStarted) {
        controller.abort()
        return
      }
      void this.engine.cancel(row.id).then((signalled) => {
        // The engine normally ends the stream with a `cancelled` event. If it
        // did not hear us, stop reading after a short grace period.
        setTimeout(() => controller.abort(), signalled ? 5_000 : 500).unref()
      })
    }
    this.active.set(row.id, requestCancel)

    // Lease heartbeat + cancel polling (pub/sub is the fast path).
    let lastBeat = 0
    const tick = setInterval(() => {
      void (async () => {
        const now = Date.now()
        if (now - lastBeat < Math.min(this.cancelPollMs, this.leaseMs / 3)) return
        lastBeat = now
        const beat = await repo.heartbeat(row.id, workerId, this.leaseMs).catch(() => undefined)
        if (beat === null) {
          lostLease = true
          controller.abort()
        } else if (beat?.cancel_requested_at) {
          requestCancel()
        }
      })()
    }, Math.max(100, Math.min(this.cancelPollMs, this.leaseMs / 3)))
    tick.unref()

    // Hard deadline: execution time limit plus a grace period for the engine to report.
    const deadline = setTimeout(() => {
      deadlineHit = true
      controller.abort()
    }, row.limits.timeoutMs + this.graceMs)
    deadline.unref()

    const stepIds = new Map<number, string>()
    let outcome: Outcome | null = null
    const startedAt = Date.now()

    try {
      if (row.cancel_requested_at) requestCancel()
      let started
      try {
        started = await this.engine.start(await this.payload(row), controller.signal)
      } catch (err) {
        if (err instanceof EngineCallError) {
          await this.handleStartFailure(row, err, log)
          return
        }
        throw err
      }
      engineStarted = true
      if (cancelRequested) void this.engine.cancel(row.id)
      const running = await repo.markRunning(row.id, workerId, this.leaseMs)
      if (!running) {
        // Lost the row (reaper or cancel finished it); stop the engine run.
        void this.engine.cancel(row.id)
        controller.abort()
        return
      }

      for await (const event of started.events) {
        const terminal = await this.consume(row.id, event, stepIds)
        if (terminal) {
          outcome = terminal
          break
        }
      }
    } catch (err) {
      if (!controller.signal.aborted && !(err instanceof EngineCallError)) throw err
      if (err instanceof EngineCallError && !controller.signal.aborted) {
        outcome = { status: 'failed', errorCode: err.code, errorMessage: err.message }
      }
    } finally {
      clearInterval(tick)
      clearTimeout(deadline)
      this.active.delete(row.id)
    }

    if (lostLease) {
      log.warn('Lease lost; another actor owns this execution now')
      return
    }
    if (!outcome) {
      if (cancelRequested) {
        outcome = { status: 'cancelled', errorCode: 'EXECUTION_CANCELLED', errorMessage: 'Execution was cancelled' }
      } else if (deadlineHit) {
        outcome = {
          status: 'timed_out',
          errorCode: 'EXECUTION_TIMEOUT',
          errorMessage: `The engine did not finish within ${row.limits.timeoutMs} ms`,
        }
      } else {
        // The engine started but the stream ended without a result. Not
        // retried: the run may already have had effects.
        outcome = {
          status: 'failed',
          errorCode: 'ENGINE_STREAM_ENDED',
          errorMessage: 'The engine connection ended before the execution finished',
        }
      }
    }
    outcome.metrics = { ...(outcome.metrics ?? {}), workerElapsedMs: Date.now() - startedAt }
    await this.finalize(row, outcome)
    log.info({ status: outcome.status }, 'Execution finished')
  }

  /** Engine refused or was unreachable before starting: bounded retry or fail. */
  private async handleStartFailure(row: ExecutionRow, err: EngineCallError, log: typeof logger) {
    if (err.retryable && row.attempts < row.max_attempts) {
      const delay = Math.min(2 ** row.attempts * 1_000, 30_000)
      const scheduled = await repo.scheduleRetry(row.id, this.opts.workerId, delay, err.code)
      if (scheduled) {
        await this.systemLog(row.id, 'WARN', 'retry_scheduled', `Engine not available (${err.code}); retry ${row.attempts + 1}/${row.max_attempts} in ${delay} ms`)
        log.warn({ code: err.code, delay }, 'Execution retry scheduled')
        return
      }
    }
    const fresh = await repo.findById(row.id)
    if (fresh?.cancel_requested_at) {
      await this.finalize(row, { status: 'cancelled', errorCode: 'EXECUTION_CANCELLED', errorMessage: 'Execution was cancelled' })
      return
    }
    await this.finalize(row, {
      status: 'failed',
      errorCode: err.code,
      errorMessage: err.retryable ? `${err.message} (gave up after ${row.attempts} attempts)` : err.message,
      errorDetails: { attempts: row.attempts, ...(err.status ? { engineStatus: err.status } : {}) },
    })
  }

  /** Persists one engine event; returns the outcome for terminal events. */
  private async consume(id: string, event: EngineEvent, stepIds: Map<number, string>): Promise<Outcome | null> {
    const seq = num(event.seq)
    switch (event.type) {
      case 'execution_started':
        await this.log(id, seq, 'INFO', 'execution_started', 'Engine started the execution', {}, null)
        return null
      case 'step_started': {
        const step = (event.step ?? {}) as { index?: unknown; name?: unknown; stepType?: unknown }
        const index = num(step.index)
        if (index === null) return null
        const stepId = await repo.startStep(id, index, String(step.name ?? `Step ${index}`), String(step.stepType ?? 'step'))
        if (stepId) stepIds.set(index, stepId)
        return null
      }
      case 'step_finished': {
        const step = (event.step ?? {}) as Record<string, unknown>
        const index = num(step.index)
        if (index === null) return null
        const status = STEP_STATUSES.has(String(step.status)) ? String(step.status) : 'failed'
        const error = step.error as { code?: string; message?: string } | null
        await repo.finishStep(
          id,
          index,
          status,
          num(step.durationMs),
          redactDeep((step.metadata ?? {}) as Record<string, unknown>),
          error ? redactText(`${error.code ?? 'ERROR'}: ${error.message ?? ''}`).slice(0, 2_000) : null
        )
        return null
      }
      case 'log': {
        const level = LEVELS.has(String(event.level)) ? String(event.level) : 'INFO'
        const stepIndex = num(event.stepIndex)
        await this.log(
          id,
          seq,
          level,
          String(event.event ?? 'log'),
          String(event.message ?? ''),
          (event.metadata ?? {}) as Record<string, unknown>,
          stepIndex !== null ? (stepIds.get(stepIndex) ?? null) : null
        )
        return null
      }
      case 'result': {
        const output = (event.output ?? {}) as { text?: unknown; format?: unknown; truncated?: unknown }
        const metrics = (event.metrics ?? {}) as Record<string, unknown>
        const text = redactText(String(output.text ?? ''))
        return {
          status: 'completed',
          output: {
            text,
            format: String(output.format ?? 'text').slice(0, 20),
            truncated: output.truncated === true,
            provider: event.provider ?? null,
            unavailableTools: Array.isArray(event.unavailableTools) ? event.unavailableTools.slice(0, 50) : [],
            artifacts: Array.isArray(event.artifacts) ? event.artifacts.slice(0, 5) : [],
          },
          outputSizeBytes: Buffer.byteLength(text, 'utf8'),
          stepCount: num(metrics.stepCount) ?? undefined,
          toolCallCount: num(metrics.toolCallCount) ?? undefined,
          metrics,
          provider: (event.provider ?? undefined) as Record<string, unknown> | undefined,
        }
      }
      case 'error': {
        const status = TERMINAL_EVENT_STATUSES.has(String(event.status)) ? String(event.status) : 'failed'
        const error = (event.error ?? {}) as { code?: unknown; message?: unknown }
        const metrics = (event.metrics ?? {}) as Record<string, unknown>
        await this.log(id, seq, status === 'failed' ? 'ERROR' : 'WARN', 'execution_' + status, String(error.message ?? status), { code: error.code }, null)
        return {
          status: status as Outcome['status'],
          errorCode: String(error.code ?? 'ENGINE_ERROR').slice(0, 64),
          errorMessage: redactText(String(error.message ?? 'Execution failed')).slice(0, 2_000),
          stepCount: num(metrics.stepCount) ?? undefined,
          toolCallCount: num(metrics.toolCallCount) ?? undefined,
          metrics,
        }
      }
      case 'delta': {
        // Live output for the SSE stream only; the final text is stored with the result.
        if (typeof event.text !== 'string' || !event.text) return null
        await publishStreamEvent(id, { type: 'delta', callIndex: num(event.callIndex), text: redactText(event.text).slice(0, 20_000) })
        return null
      }
      case 'model_call': {
        const c = (event.call ?? {}) as Record<string, unknown>
        const index = num(c.index)
        if (index === null) return null
        const str = (v: unknown, max: number) => (typeof v === 'string' && v ? v.slice(0, max) : null)
        const call = {
          callIndex: index,
          turn: num(c.turn),
          attempt: num(c.attempt),
          provider: str(c.provider, 32) ?? 'unknown',
          model: str(c.model, 120) ?? 'unknown',
          requestedProvider: str(c.requestedProvider, 32),
          requestedModel: str(c.requestedModel, 120),
          fallbackReason: str(c.fallbackReason, 64),
          credentialSource: str(c.credentialSource, 16),
          simulated: c.simulated === true,
          status: (c.status === 'completed' ? 'completed' : 'failed') as 'completed' | 'failed',
          errorCode: str(c.errorCode, 64),
          // Provider-reported only; null stays null.
          inputTokens: num(c.inputTokens),
          outputTokens: num(c.outputTokens),
          totalTokens: num(c.totalTokens),
          durationMs: num(c.durationMs),
          providerRequestId: str(c.providerRequestId, 160),
          finishReason: str(c.finishReason, 48),
          streamed: c.streamed === true,
        }
        // Published only when newly stored, so a duplicate event never reaches the stream twice.
        if (await aiRepository.insertModelCall(id, call)) await publishStreamEvent(id, { type: 'model_call', call })
        return null
      }
      default:
        return null
    }
  }

  private async log(
    id: string,
    seq: number | null,
    level: string,
    eventType: string,
    message: string,
    metadata: Record<string, unknown>,
    stepId: string | null
  ) {
    await repo.insertLog(id, {
      seq,
      level,
      eventType,
      message: redactText(message).slice(0, 2_000),
      metadata: redactDeep(metadata),
      stepId,
      retentionDays: env.EXECUTION_LOG_RETENTION_DAYS,
    })
  }

  /** Worker-originated log lines use seq numbers above the engine's range. */
  private async systemLog(id: string, level: string, eventType: string, message: string) {
    try {
      const seq = 1_000_000 + (await repo.nextLocalSeq(id)) // never collides with engine seqs
      await this.log(id, seq, level, eventType, message, { source: 'worker' }, null)
    } catch {
      /* logging must never break execution */
    }
  }

  /** Terminal transition + metrics + artifacts. No-op if already finished. */
  private async finalize(row: ExecutionRow, outcome: Outcome): Promise<void> {
    const outputArtifacts = (outcome.output as { artifacts?: unknown[] } | undefined)?.artifacts ?? []
    if (outcome.output) delete (outcome.output as { artifacts?: unknown }).artifacts
    const metrics = outcome.metrics ?? {}
    const provider = (outcome.provider ?? (outcome.output as { provider?: Record<string, unknown> } | undefined)?.provider ?? {}) as Record<string, unknown>

    const finished = await repo.run(async (client) => {
      const ok = await repo.finish(client, row.id, this.opts.workerId, outcome)
      if (!ok) return false
      const fresh = await repo.findById(row.id, client)
      await repo.upsertMetrics(client, row.id, {
        durationMs: fresh?.duration_ms ?? null,
        queueWaitMs: fresh?.queue_wait_ms ?? null,
        latencyMs: num(metrics.engineDurationMs),
        inputSizeBytes: row.input_size_bytes,
        outputSizeBytes: outcome.outputSizeBytes ?? null,
        stepCount: outcome.stepCount ?? fresh?.step_count ?? 0,
        toolCallCount: outcome.toolCallCount ?? fresh?.tool_call_count ?? 0,
        // Only provider-reported numbers; null otherwise. Never estimated.
        inputTokens: num(metrics.inputTokens),
        outputTokens: num(metrics.outputTokens),
        modelProvider: typeof provider.name === 'string' ? provider.name.slice(0, 64) : null,
        modelName: typeof provider.model === 'string' ? provider.model.slice(0, 120) : null,
        providerSimulated: provider.simulated === true,
        modelCallCount: num(metrics.modelCallCount),
        requestedProvider: row.run_config.routing?.provider ?? null,
        requestedModel: row.run_config.routing?.model ?? null,
        fallbackReason: fallbackReason(metrics.fallback ?? provider.fallback),
        credentialSource: typeof provider.credentialSource === 'string' ? provider.credentialSource.slice(0, 16) : null,
      })
      return true
    })
    if (finished) await settleQuietly(row.id)
    if (finished && (outcome.status === 'failed' || outcome.status === 'timed_out')) {
      const agent = await dbPool.query<{ name: string }>('SELECT name FROM agents WHERE id = $1', [row.agent_id])
      await notificationService.create({
        userId: row.user_id,
        category: 'execution',
        priority: 'high',
        title: `${(agent.rows[0]?.name ?? 'Agent').slice(0, 120)} ${outcome.status === 'timed_out' ? 'timed out' : 'could not finish a run'}`,
        body: outcome.errorMessage ?? 'Open the run to see its log.',
        entityType: 'execution',
        entityId: row.id,
      })
    }
    if (!finished || outcome.status !== 'completed') return
    await this.storeArtifacts(row.id, outputArtifacts)
  }

  private async storeArtifacts(executionId: string, items: unknown[]) {
    for (const item of items) {
      const a = item as { filename?: unknown; mimeType?: unknown; content?: unknown }
      const mime = String(a.mimeType ?? '')
      const ext = ALLOWED_ARTIFACT_TYPES[mime]
      if (!ext || typeof a.content !== 'string') {
        await this.systemLog(executionId, 'WARN', 'artifact_rejected', `Artifact type not allowed: ${mime.slice(0, 60)}`)
        continue
      }
      const buffer = Buffer.from(redactText(a.content), 'utf8')
      if (buffer.length > env.ARTIFACT_MAX_BYTES) {
        await this.systemLog(executionId, 'WARN', 'artifact_rejected', `Artifact exceeds ${env.ARTIFACT_MAX_BYTES} bytes`)
        continue
      }
      let ref: string | null = null
      try {
        ref = await this.storage.put(buffer, ext)
        const storedRef = ref
        await repo.run((client) =>
          repo.insertArtifact(client, {
            executionId,
            filename: safeFilename(String(a.filename ?? 'output'), mime),
            mimeType: mime,
            sizeBytes: buffer.length,
            storageRef: storedRef,
            checksum: crypto.createHash('sha256').update(buffer).digest('hex'),
            retentionDays: env.ARTIFACT_RETENTION_DAYS,
          })
        )
      } catch (err) {
        if (ref) await this.storage.delete(ref).catch(() => undefined)
        logger.warn({ executionId, err: (err as Error).message }, 'Artifact store failed')
      }
    }
  }
}

/**
 * Recovery loop, safe to run in several workers at once (every transition is
 * a guarded UPDATE):
 *   1. re-enqueue due `queued` rows whose message may be lost;
 *   2. recover rows whose worker lease expired (crashed/stuck worker):
 *        cancel requested -> cancelled; `pending` (engine never confirmed) ->
 *        back to queued while attempts remain; otherwise -> failed WORKER_LOST;
 *   3. retention: delete expired artifacts and logs.
 */
export async function reapOnce(storage: ArtifactStorage = artifactStorage): Promise<{
  enqueued: number
  recovered: number
  purged: number
}> {
  let enqueued = 0
  for (const id of await repo.dueForEnqueue(env.EXECUTION_REQUEUE_AFTER_MS)) {
    if (await enqueue(id)) enqueued++
  }

  let recovered = 0
  for (const row of await repo.expiredLeases()) {
    if (row.status === 'pending' && !row.cancel_requested_at && row.attempts < row.max_attempts) {
      if (await repo.requeueExpired(row.id)) {
        recovered++
        continue
      }
    }
    const done = await repo.run(async (client) => {
      if (!(await repo.lockExpired(client, row.id))) return false
      const cancelled = row.cancel_requested_at !== null
      return repo.finish(client, row.id, null, cancelled
        ? { status: 'cancelled', errorCode: 'EXECUTION_CANCELLED', errorMessage: 'Execution was cancelled (worker stopped responding)' }
        : {
            status: 'failed',
            errorCode: 'WORKER_LOST',
            errorMessage: 'The worker running this execution stopped responding. It was not retried because it may already have started.',
            errorDetails: { attempts: row.attempts, previousStatus: row.status },
          })
    })
    if (done) {
      recovered++
      await settleQuietly(row.id)
    }
  }
  await sweepRunPayments()

  let purged = 0
  for (const artifact of await repo.expiredArtifacts()) {
    await storage.delete(artifact.storage_ref).catch(() => undefined)
    await repo.deleteArtifact(artifact.id)
    purged++
  }
  purged += await repo.purgeExpiredLogs()
  return { enqueued, recovered, purged }
}
