import crypto from 'node:crypto'
import { env } from '../../config/env.js'
import { AppError } from '../../utils/apiResponse.js'
import { authRepository } from '../auth/auth.repository.js'
import { routeModel } from '../ai/ai.modelRouter.js'
import { aiService } from '../ai/ai.service.js'
import { credentialStorageEnabled } from '../ai/ai.crypto.js'
import { aiRepository } from '../ai/ai.repository.js'
import { toModelCallDto } from '../ai/ai.dto.js'
import { agentsRepository } from '../agents/agents.repository.js'
import { loadViewableAgent } from '../agents/agents.access.js'
import { findSecret } from '../agents/agents.sanitize.js'
import type { VersionRow } from '../agents/agents.types.js'
import { workspacesService } from '../workspaces/workspaces.service.js'
import { artifactStorage, InvalidArtifactRef } from './artifacts.storage.js'
import {
  attachHold,
  claimReceipt,
  holdCredits,
  paymentOf,
  paymentRequired,
  releaseHoldQuietly,
  runPriceOf,
  settleQuietly,
} from './executions.billing.js'
import { EngineClient } from './engine.client.js'
import { toArtifactDto, toExecutionDto, toLogDto, toMetricsDto, toStepDto } from './executions.dto.js'
import { enqueue, publishCancel } from './executions.queue.js'
import { executionsRepository as repo } from './executions.repository.js'
import { isTerminal, type ExecutionRow, type ResolvedLimits, type RunConfig } from './executions.types.js'
import type { CreateExecutionBody, ListExecutionsQuery, LogsQuery } from './executions.validator.js'

const TOOL_KEY = /^[a-z0-9][a-z0-9_-]{0,63}$/
const MODEL_KEYS = ['temperature', 'maxTokens', 'responseFormat', 'personality', 'knowledge'] as const

export function serverLimits() {
  return {
    maxConcurrentPerUser: env.EXEC_MAX_CONCURRENT_PER_USER,
    maxConcurrentPerTeam: env.EXEC_MAX_CONCURRENT_PER_TEAM,
    defaultTimeoutMs: Math.min(env.EXEC_DEFAULT_TIMEOUT_MS, env.EXEC_MAX_TIMEOUT_MS),
    maxTimeoutMs: env.EXEC_MAX_TIMEOUT_MS,
    maxInputChars: env.EXEC_MAX_INPUT_CHARS,
    maxOutputChars: env.EXEC_MAX_OUTPUT_CHARS,
    maxSteps: env.EXEC_MAX_STEPS,
    maxToolCalls: env.EXEC_MAX_TOOL_CALLS,
  }
}

const notFound = () => new AppError('Execution not found', 404, 'EXECUTION_NOT_FOUND')

/**
 * Resolves the limits for one run. A requested value may only lower the
 * server maximum; anything above is rejected rather than silently clamped.
 */
export function resolveLimits(config: CreateExecutionBody['config']): ResolvedLimits {
  const max = serverLimits()
  const requested = config ?? {}
  const pairs: [keyof ResolvedLimits, number, number][] = [
    ['timeoutMs', requested.timeoutMs ?? max.defaultTimeoutMs, max.maxTimeoutMs],
    ['maxSteps', requested.maxSteps ?? max.maxSteps, max.maxSteps],
    ['maxToolCalls', requested.maxToolCalls ?? max.maxToolCalls, max.maxToolCalls],
    ['maxOutputChars', requested.maxOutputChars ?? max.maxOutputChars, max.maxOutputChars],
  ]
  const over = pairs.filter(([, value, ceiling]) => value > ceiling)
  if (over.length) {
    throw new AppError('A requested limit exceeds the server maximum', 422, 'LIMIT_EXCEEDS_MAXIMUM', {
      limits: Object.fromEntries(over.map(([k, v, c]) => [k, { requested: v, maximum: c }])),
    })
  }
  return Object.fromEntries(pairs.map(([k, v]) => [k, v])) as unknown as ResolvedLimits
}

/** Builds the frozen run configuration from an immutable version snapshot. */
export function buildRunConfig(agent: { id: string; name: string }, version: VersionRow): RunConfig {
  const cfg = (version.model_config ?? {}) as Record<string, unknown>
  const missing: string[] = []
  const prompt = typeof version.system_prompt === 'string' ? version.system_prompt.trim() : ''
  if (!prompt) missing.push('systemPrompt')
  if (typeof cfg.modelProvider !== 'string' || !cfg.modelProvider.trim()) missing.push('modelConfig.modelProvider')
  if (typeof cfg.modelVariant !== 'string' || !cfg.modelVariant.trim()) missing.push('modelConfig.modelVariant')
  if (missing.length) {
    throw new AppError(
      'This version cannot be executed: its configuration is incomplete',
      422,
      'VERSION_NOT_EXECUTABLE',
      { missing }
    )
  }
  // Defence in depth: never forward a credential-looking value to the engine.
  if (findSecret({ prompt, cfg })) {
    throw new AppError('This version contains a credential-like value and cannot be executed', 422, 'VERSION_NOT_EXECUTABLE')
  }
  const modelConfig: RunConfig['version']['modelConfig'] = {
    modelProvider: String(cfg.modelProvider).trim().slice(0, 40),
    modelVariant: String(cfg.modelVariant).trim().slice(0, 80),
  }
  for (const key of MODEL_KEYS) {
    const value = cfg[key]
    if (key === 'temperature' && typeof value === 'number' && value >= 0 && value <= 2) modelConfig.temperature = value
    if (key === 'maxTokens' && typeof value === 'number' && Number.isInteger(value) && value > 0)
      modelConfig.maxTokens = Math.min(value, 32_000)
    if ((key === 'responseFormat' || key === 'personality') && typeof value === 'string' && value.trim())
      modelConfig[key] = value.trim().slice(0, key === 'responseFormat' ? 40 : 60)
    if (key === 'knowledge' && typeof value === 'string' && value.trim()) modelConfig.knowledge = value.trim().slice(0, 8_000)
  }

  // Tools come from the immutable version snapshot (enabled entries only).
  const snapshotTools = (version.workflow_snapshot as { tools?: unknown })?.tools
  const tools: { toolKey: string }[] = []
  if (Array.isArray(snapshotTools)) {
    const seen = new Set<string>()
    for (const t of snapshotTools as { toolKey?: unknown; isEnabled?: unknown }[]) {
      if (!t || t.isEnabled === false || typeof t.toolKey !== 'string') continue
      if (!TOOL_KEY.test(t.toolKey) || seen.has(t.toolKey) || seen.size >= 50) continue
      seen.add(t.toolKey)
      tools.push({ toolKey: t.toolKey })
    }
  }

  return {
    agent: { id: agent.id, name: agent.name.slice(0, 140) },
    version: { id: version.id, versionNumber: version.version_number, systemPrompt: prompt.slice(0, 20_000), modelConfig },
    tools,
  }
}

function fingerprint(userId: string, body: CreateExecutionBody): string {
  const canonical = JSON.stringify({
    u: userId,
    a: body.agentId,
    v: body.versionId ?? null,
    m: body.input.message,
    c: body.input.context ?? null,
    l: body.config ?? null,
    o: body.model ?? null,
  })
  return crypto.createHash('sha256').update(canonical).digest('hex')
}

class ExecutionsService {
  constructor(private readonly engine = new EngineClient()) {}

  // ---------------------------------------------------------------- access
  /**
   * Execution privacy: visible to whoever started it, and to the team
   * Owners/Admins of the workspace the run was recorded in. Everyone else
   * gets 404 so execution IDs cannot be probed. Cancel and artifact access
   * use the same rule.
   */
  private async loadAccessible(executionId: string, userId: string): Promise<ExecutionRow> {
    const row = await repo.findById(executionId)
    if (!row) throw notFound()
    if (row.user_id === userId) return row
    if (row.workspace_id && row.team_id) {
      const role = await workspacesService.effectiveRoleIn(row.team_id, row.workspace_id, userId)
      if (role === 'Owner' || role === 'Admin') return row
    }
    throw notFound()
  }

  private async isWorkspaceAdmin(workspaceId: string, userId: string): Promise<boolean> {
    const ws = await workspacesService.getWorkspaceTeam(workspaceId)
    if (!ws) return false
    const role = await workspacesService.effectiveRoleIn(ws.teamId, workspaceId, userId)
    return role === 'Owner' || role === 'Admin'
  }

  // -------------------------------------------------------------- creation
  public async create(userId: string, body: CreateExecutionBody, headerKey: string | undefined) {
    const idempotencyKey = headerKey ?? body.idempotencyKey ?? null
    if (headerKey && body.idempotencyKey && headerKey !== body.idempotencyKey) {
      throw new AppError('Idempotency-Key header and body idempotencyKey differ', 400, 'IDEMPOTENCY_KEY_MISMATCH')
    }
    const print = fingerprint(userId, body)

    if (idempotencyKey) {
      const existing = await repo.findByIdempotencyKey(userId, idempotencyKey)
      if (existing) return this.replay(existing, print)
    }

    if (!this.engine.configured) {
      throw new AppError(
        'Agent execution is not enabled on this server (engine token not configured)',
        503,
        'EXECUTION_DISABLED'
      )
    }

    // Input bounds.
    const limits = serverLimits()
    if (body.input.message.length > limits.maxInputChars) {
      throw new AppError(`Input message exceeds ${limits.maxInputChars} characters`, 413, 'INPUT_TOO_LARGE', {
        maxInputChars: limits.maxInputChars,
      })
    }
    const resolved = resolveLimits(body.config)

    // Agent + permissions (404 for agents the caller cannot see).
    const access = await loadViewableAgent(body.agentId, userId)
    const { agent, permissions, role } = access
    if (agent.status === 'archived') {
      throw new AppError('Archived agents cannot be executed', 409, 'AGENT_ARCHIVED')
    }
    if (agent.workspace_id && role) {
      const perms = await authRepository.getPermissionsForRole(role)
      if (!perms.includes('executions:run')) {
        throw new AppError('Your workspace role cannot run agents', 403, 'EXECUTION_FORBIDDEN')
      }
    }

    const { version, mode } = await this.resolveVersion(access.agent, permissions.canEdit, body.versionId)
    const runConfig = buildRunConfig(agent, version)

    // Model routing (Step 7): resolve and check before anything is queued.
    if (body.model && !permissions.canEdit && (version.model_config as { allowModelOverride?: unknown })?.allowModelOverride !== true) {
      throw new AppError('This agent does not allow choosing a different model', 403, 'MODEL_OVERRIDE_FORBIDDEN')
    }
    const userProviders = credentialStorageEnabled()
      ? new Set((await aiRepository.listCredentials(userId)).filter((c) => c.validation_status !== 'invalid').map((c) => c.provider))
      : new Set<never>()
    const decision = routeModel({
      modelConfig: runConfig.version.modelConfig,
      override: body.model,
      toolCount: runConfig.tools.length,
      userProviders,
      catalog: await aiService.catalog(),
    })
    runConfig.routing = {
      provider: decision.provider,
      model: decision.model,
      fallback: decision.fallback,
      secondFallback: decision.secondFallback,
      stream: decision.stream,
      source: decision.source,
    }

    // Payment: a priced agent charges everyone but its editors. Nothing is
    // queued until the run is paid for.
    const price = permissions.canEdit ? null : runPriceOf(agent.pricing_config)
    if (price && !body.payment) throw paymentRequired(agent, price)
    const holdId = price && body.payment?.method === 'credits' ? await holdCredits(userId, price) : null

    // Recorded in the agent's workspace only when the runner belongs to it;
    // marketplace users' runs stay in their personal history.
    const workspaceId = agent.workspace_id && role ? agent.workspace_id : null
    const teamId = workspaceId ? agent.team_id : null
    const input = { message: body.input.message, ...(body.input.context ? { context: body.input.context } : {}) }
    const inputSizeBytes = Buffer.byteLength(JSON.stringify(input), 'utf8')

    let executionId: string
    let raced = false
    try {
      executionId = await repo.run(async (client) => {
        await repo.lockQuota(client, userId, teamId)
        if (idempotencyKey) {
          // A concurrent request with the same key won the lock first.
          const winner = await repo.findByIdempotencyKey(userId, idempotencyKey, client)
          if (winner) {
            raced = true
            return winner.id
          }
        }
        const active = await repo.countActive(client, userId, teamId)
        if (active.user_active >= limits.maxConcurrentPerUser) {
          throw new AppError(
            `You already have ${active.user_active} active executions (limit ${limits.maxConcurrentPerUser}). Wait for one to finish or cancel it.`,
            429,
            'EXECUTION_QUOTA_EXCEEDED',
            { scope: 'user', active: active.user_active, limit: limits.maxConcurrentPerUser }
          )
        }
        if (teamId && active.team_active >= limits.maxConcurrentPerTeam) {
          throw new AppError(
            `This team already has ${active.team_active} active executions (limit ${limits.maxConcurrentPerTeam}).`,
            429,
            'EXECUTION_QUOTA_EXCEEDED',
            { scope: 'team', active: active.team_active, limit: limits.maxConcurrentPerTeam }
          )
        }
        const id = await repo.insert(client, {
          agentId: agent.id,
          versionId: version.id,
          userId,
          workspaceId,
          mode,
          input,
          runConfig,
          limits: resolved,
          inputSizeBytes,
          maxAttempts: env.EXECUTION_MAX_ATTEMPTS,
          idempotencyKey,
          fingerprint: print,
        })
        if (holdId) await attachHold(client, holdId, id)
        if (price && body.payment?.method === 'c402') {
          await claimReceipt(client, { receiptId: body.payment.receiptId, userId, agentId: agent.id, executionId: id, price })
        }
        await repo.audit(client, {
          actorUserId: userId,
          teamId,
          action: 'execution.created',
          executionId: id,
          metadata: { agentId: agent.id, versionId: version.id, mode, paidWith: price ? body.payment?.method : null },
        })
        return id
      })
    } catch (err) {
      if (holdId) await releaseHoldQuietly(holdId)
      // Unique violation on (user_id, idempotency_key) from a concurrent request.
      if ((err as { code?: string }).code === '23505' && idempotencyKey) {
        const existing = await repo.findByIdempotencyKey(userId, idempotencyKey)
        if (existing) return this.replay(existing, print)
      }
      throw err
    }

    const row = await repo.findById(executionId)
    if (!row) throw notFound()
    // Another request with the same key created the run; it holds its own payment.
    if (raced && holdId) await releaseHoldQuietly(holdId)
    if (raced || row.request_fingerprint !== print) return this.replay(row, print)
    if (row.status === 'queued') await enqueue(row.id)
    return { execution: toExecutionDto(row), replayed: false }
  }

  private replay(existing: ExecutionRow, print: string) {
    if (existing.request_fingerprint !== print) {
      throw new AppError(
        'This idempotency key was already used for a different request',
        409,
        'IDEMPOTENCY_KEY_REUSED',
        { executionId: existing.id }
      )
    }
    return { execution: toExecutionDto(existing), replayed: true }
  }

  /**
   * Version resolution (documented in docs/API_EXECUTIONS.md):
   *  - explicit versionId: must belong to the agent. Released versions run for
   *    anyone who may run the agent while it is published; editors may also
   *    run drafts and released versions of unpublished agents ("test" mode).
   *  - no versionId: the agent's current published version. Editors of an
   *    unpublished agent fall back to its current version or latest draft.
   */
  private async resolveVersion(
    agent: { id: string; status: string; current_published_version_id: string | null },
    canEdit: boolean,
    versionId: string | undefined
  ): Promise<{ version: VersionRow; mode: 'release' | 'test' }> {
    const published = agent.status === 'published'
    if (versionId) {
      const version = await agentsRepository.findVersion(agent.id, versionId)
      const released = Boolean(version?.published_at) && version?.status !== 'failed'
      if (!version || (!released && !canEdit)) {
        throw new AppError('Version not found', 404, 'VERSION_NOT_FOUND')
      }
      if (!published && !canEdit) {
        throw new AppError('This agent is not published', 409, 'AGENT_NOT_PUBLISHED')
      }
      return { version, mode: released && published ? 'release' : 'test' }
    }

    if (published && agent.current_published_version_id) {
      const version = await agentsRepository.findVersion(agent.id, agent.current_published_version_id)
      if (version) return { version, mode: 'release' }
    }
    if (!canEdit) throw new AppError('This agent is not published', 409, 'AGENT_NOT_PUBLISHED')

    const fallbackId =
      agent.current_published_version_id ??
      (await agentsRepository.run((client) => agentsRepository.latestDraftVersionId(client, agent.id)))
    const version = fallbackId ? await agentsRepository.findVersion(agent.id, fallbackId) : null
    if (!version) {
      throw new AppError(
        'This agent has no version to run yet. Save a version in Agent Builder first.',
        409,
        'NO_EXECUTABLE_VERSION'
      )
    }
    return { version, mode: 'test' }
  }

  // ----------------------------------------------------------------- reads
  public async list(userId: string, q: ListExecutionsQuery) {
    let scope: 'own' | 'workspace' = 'own'
    if (q.workspaceId && (await this.isWorkspaceAdmin(q.workspaceId, userId))) scope = 'workspace'
    const { rows, total } = await repo.list(userId, q, scope)
    return {
      items: rows.map(toExecutionDto),
      meta: {
        page: q.page,
        limit: q.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / q.limit)),
        sortBy: 'createdAt',
        sortOrder: 'desc' as const,
      },
      scope,
    }
  }

  /** Real aggregate counts/durations for the caller's visible history. */
  public async summary(userId: string, workspaceId: string | undefined) {
    let scope: 'own' | 'workspace' = 'own'
    if (workspaceId && (await this.isWorkspaceAdmin(workspaceId, userId))) scope = 'workspace'
    const rows = await repo.summary(userId, workspaceId ?? null, scope)
    const byStatus = Object.fromEntries(rows.map((r) => [r.status, r.n]))
    const finished = rows.filter((r) => isTerminal(r.status))
    const total = rows.reduce((s, r) => s + r.n, 0)
    const timed = finished.filter((r) => r.avg_ms !== null)
    const weight = timed.reduce((s, r) => s + r.n, 0)
    return {
      scope,
      total,
      byStatus,
      averageDurationMs: weight ? Math.round(timed.reduce((s, r) => s + (r.avg_ms ?? 0) * r.n, 0) / weight) : null,
    }
  }

  public async get(executionId: string, userId: string) {
    const row = await this.loadAccessible(executionId, userId)
    return toExecutionDto(row)
  }

  public async steps(executionId: string, userId: string) {
    await this.loadAccessible(executionId, userId)
    return (await repo.steps(executionId)).map(toStepDto)
  }

  public async logs(executionId: string, userId: string, q: LogsQuery) {
    const row = await this.loadAccessible(executionId, userId)
    const rows = await repo.logs(executionId, q.afterSeq, q.limit)
    const hasMore = rows.length > q.limit
    const page = rows.slice(0, q.limit)
    const last = page.at(-1)
    return {
      logs: page.map(toLogDto),
      nextAfterSeq: last?.seq ?? q.afterSeq,
      hasMore,
      executionStatus: row.status,
    }
  }

  public async modelCalls(executionId: string, userId: string) {
    await this.loadAccessible(executionId, userId)
    return (await aiRepository.listModelCalls(executionId)).map(toModelCallDto)
  }

  /** Visibility check for the live stream (404 for executions the caller may not see). */
  public async loadForStream(executionId: string, userId: string) {
    return toExecutionDto(await this.loadAccessible(executionId, userId))
  }

  public async metrics(executionId: string, userId: string) {
    const row = await this.loadAccessible(executionId, userId)
    return toMetricsDto(row, await repo.metrics(executionId))
  }

  public async artifacts(executionId: string, userId: string) {
    await this.loadAccessible(executionId, userId)
    return (await repo.artifacts(executionId)).map(toArtifactDto)
  }

  public async downloadArtifact(executionId: string, artifactId: string, userId: string) {
    await this.loadAccessible(executionId, userId)
    const artifact = await repo.artifact(executionId, artifactId)
    if (!artifact) throw new AppError('Artifact not found', 404, 'ARTIFACT_NOT_FOUND')
    if (artifact.retention_expires_at && new Date(artifact.retention_expires_at) < new Date()) {
      throw new AppError('Artifact has expired', 410, 'ARTIFACT_EXPIRED')
    }
    try {
      const content = await artifactStorage.get(artifact.storage_ref)
      return { artifact: toArtifactDto(artifact), content }
    } catch (err) {
      if (err instanceof InvalidArtifactRef) throw new AppError('Artifact not found', 404, 'ARTIFACT_NOT_FOUND')
      throw new AppError('Artifact content is no longer available', 410, 'ARTIFACT_UNAVAILABLE')
    }
  }

  // ---------------------------------------------------------- cancellation
  public async cancel(executionId: string, userId: string) {
    const row = await this.loadAccessible(executionId, userId)
    const outcome = await repo.run(async (client) => {
      const locked = await repo.lockRow(client, executionId)
      if (!locked) throw notFound()
      if (isTerminal(locked.status)) return 'finished' as const
      if (locked.status === 'queued') {
        await repo.cancelQueued(client, executionId, userId)
        await repo.audit(client, {
          actorUserId: userId,
          teamId: row.team_id,
          action: 'execution.cancelled',
          executionId,
          metadata: { from: 'queued' },
        })
        return 'cancelled' as const
      }
      await repo.requestCancel(client, executionId, userId)
      await repo.audit(client, {
        actorUserId: userId,
        teamId: row.team_id,
        action: 'execution.cancel_requested',
        executionId,
        metadata: { from: locked.status },
      })
      return 'requested' as const
    })

    if (outcome === 'finished') {
      throw new AppError('This execution has already finished', 409, 'EXECUTION_ALREADY_FINISHED', {
        status: row.status,
      })
    }
    if (outcome === 'requested') await publishCancel(executionId)
    if (outcome === 'cancelled') await settleQuietly(executionId)
    const fresh = await repo.findById(executionId)
    return { execution: toExecutionDto(fresh ?? row), outcome }
  }

  /** What paid for this run (null when it was free). Same access as the run itself. */
  public async payment(executionId: string, userId: string) {
    await this.loadAccessible(executionId, userId)
    return { payment: await paymentOf(executionId) }
  }

  // ---------------------------------------------------------- capabilities
  public async capabilities() {
    const engine = await this.engine.capabilities()
    const providers = (engine?.providers ?? {}) as Record<string, boolean>
    return {
      executionEnabled: this.engine.configured,
      engineReachable: engine !== null,
      supportedExecutionTypes: (engine?.executionTypes as string[] | undefined) ?? [],
      supportedTools: ((engine?.tools as unknown[] | undefined) ?? []).filter(
        (t): t is string => typeof t === 'string'
      ),
      // Registered, but waiting for a key on the engine (for example web search).
      toolsNeedingSetup: ((engine?.toolsNeedingSetup as unknown[] | undefined) ?? []).filter(
        (t): t is string => typeof t === 'string'
      ),
      providers: {
        openai: providers.openai === true,
        anthropic: providers.anthropic === true,
        gemini: providers.gemini === true,
      },
      providerMode: engine?.providerMode === 'mock' ? 'mock' : engine ? 'live' : null,
      limits: serverLimits(),
    }
  }
}

export const executionsService = new ExecutionsService()
