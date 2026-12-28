import type { PoolClient, QueryResultRow } from 'pg'
import { dbPool, withTransaction } from '../../config/database.js'
import type {
  ArtifactRow,
  ExecutionInput,
  ExecutionRow,
  ExecutionStatus,
  LogRow,
  MetricsRow,
  ResolvedLimits,
  RunConfig,
  StepRow,
} from './executions.types.js'
import type { ListExecutionsQuery } from './executions.validator.js'

const COLUMNS = `
  e.id, e.agent_id, a.name AS agent_name, e.agent_version_id, v.version_number,
  e.user_id, u.username AS user_username, e.workspace_id, w.name AS workspace_name, w.team_id,
  e.status, e.mode, e.trigger_source, e.execution_type, e.input, e.output, e.limits, e.run_config,
  e.error_code, e.error_message, e.error_details, e.attempts, e.max_attempts, e.worker_id,
  e.lease_expires_at, e.available_at, e.claimed_at, e.cancel_requested_at, e.started_at,
  e.completed_at, e.duration_ms, e.input_size_bytes, e.output_size_bytes, e.step_count,
  e.tool_call_count, e.queue_wait_ms, e.idempotency_key, e.request_fingerprint,
  e.created_at, e.updated_at`

const JOINS = `
  FROM executions e
  LEFT JOIN agents a ON a.id = e.agent_id
  LEFT JOIN agent_versions v ON v.id = e.agent_version_id
  LEFT JOIN users u ON u.id = e.user_id
  LEFT JOIN workspaces w ON w.id = e.workspace_id`

export interface InsertExecution {
  agentId: string
  versionId: string
  userId: string
  workspaceId: string | null
  mode: 'release' | 'test'
  input: ExecutionInput
  runConfig: RunConfig
  limits: ResolvedLimits
  inputSizeBytes: number
  maxAttempts: number
  idempotencyKey: string | null
  fingerprint: string
}

export interface FinishUpdate {
  status: Extract<ExecutionStatus, 'completed' | 'failed' | 'cancelled' | 'timed_out'>
  output?: Record<string, unknown> | null
  errorCode?: string | null
  errorMessage?: string | null
  errorDetails?: Record<string, unknown> | null
  outputSizeBytes?: number | null
  stepCount?: number
  toolCallCount?: number
}

export interface MetricsInput {
  durationMs: number | null
  queueWaitMs: number | null
  latencyMs: number | null
  inputSizeBytes: number | null
  outputSizeBytes: number | null
  stepCount: number
  toolCallCount: number
  inputTokens: number | null
  outputTokens: number | null
  modelProvider: string | null
  modelName: string | null
  providerSimulated: boolean
  modelCallCount?: number | null
  requestedProvider?: string | null
  requestedModel?: string | null
  fallbackReason?: string | null
  credentialSource?: string | null
}

class ExecutionsRepository {
  private query<T extends QueryResultRow>(sql: string, params: unknown[] = [], client?: PoolClient) {
    return (client ?? dbPool).query<T>(sql, params)
  }

  public run<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    return withTransaction(work)
  }

  // ------------------------------------------------------------------ reads
  public async findById(id: string, client?: PoolClient): Promise<ExecutionRow | null> {
    const res = await this.query<ExecutionRow>(`SELECT ${COLUMNS} ${JOINS} WHERE e.id = $1`, [id], client)
    return res.rows[0] ?? null
  }

  public async findByIdempotencyKey(userId: string, key: string, client?: PoolClient) {
    const res = await this.query<ExecutionRow>(
      `SELECT ${COLUMNS} ${JOINS} WHERE e.user_id = $1 AND e.idempotency_key = $2`,
      [userId, key],
      client
    )
    return res.rows[0] ?? null
  }

  /**
   * History. `scope` decides visibility (computed by the service):
   *   - own:       only the caller's runs (optionally within one workspace);
   *   - workspace: every run in the workspace (Owner/Admin).
   */
  public async list(
    userId: string,
    q: ListExecutionsQuery,
    scope: 'own' | 'workspace'
  ): Promise<{ rows: ExecutionRow[]; total: number }> {
    const where: string[] = []
    const params: unknown[] = []
    const p = (v: unknown) => {
      params.push(v)
      return `$${params.length}`
    }
    if (scope === 'own') where.push(`e.user_id = ${p(userId)}`)
    if (q.workspaceId) where.push(`e.workspace_id = ${p(q.workspaceId)}`)
    if (q.status?.length) where.push(`e.status = ANY(${p(q.status)}::varchar[])`)
    if (q.agentId) where.push(`e.agent_id = ${p(q.agentId)}`)
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : ''
    const filterParams = [...params]
    const [count, rows] = await Promise.all([
      this.query<{ total: number }>(`SELECT COUNT(*)::int AS total FROM executions e ${clause}`, filterParams),
      this.query<ExecutionRow>(
        `SELECT ${COLUMNS} ${JOINS} ${clause}
         ORDER BY e.created_at DESC, e.id DESC
         LIMIT ${p(q.limit)} OFFSET ${p((q.page - 1) * q.limit)}`,
        params
      ),
    ])
    return { rows: rows.rows, total: count.rows[0]?.total ?? 0 }
  }

  public async summary(userId: string, workspaceId: string | null, scope: 'own' | 'workspace') {
    const params: unknown[] = []
    const where: string[] = []
    if (scope === 'own') {
      params.push(userId)
      where.push(`user_id = $${params.length}`)
    }
    if (workspaceId) {
      params.push(workspaceId)
      where.push(`workspace_id = $${params.length}`)
    }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : ''
    const res = await this.query<{ status: string; n: number; avg_ms: number | null }>(
      `SELECT status, COUNT(*)::int AS n, AVG(duration_ms)::int AS avg_ms
       FROM executions ${clause} GROUP BY status`,
      params
    )
    return res.rows
  }

  public async steps(executionId: string): Promise<StepRow[]> {
    const res = await this.query<StepRow>(
      `SELECT id, step_index, step_name, step_type, status, started_at, completed_at,
              duration_ms, metadata, error_message
       FROM execution_steps WHERE execution_id = $1 ORDER BY step_index`,
      [executionId]
    )
    return res.rows
  }

  public async logs(executionId: string, afterSeq: number, limit: number): Promise<LogRow[]> {
    const res = await this.query<LogRow>(
      `SELECT id, seq, level, event_type, message, metadata, step_id, logged_at
       FROM execution_logs
       WHERE execution_id = $1 AND COALESCE(seq, 0) > $2
       ORDER BY seq NULLS FIRST, logged_at, id
       LIMIT $3`,
      [executionId, afterSeq, limit + 1]
    )
    return res.rows
  }

  public async metrics(executionId: string): Promise<MetricsRow | null> {
    const res = await this.query<MetricsRow>(
      `SELECT duration_ms, queue_wait_ms, latency_ms, input_size_bytes, output_size_bytes,
              step_count, tool_call_count, input_tokens, output_tokens, total_tokens,
              model_provider, model_name, provider_simulated, cpu_ms, memory_mb, model_call_count,
              requested_provider, requested_model, fallback_reason, credential_source,
              estimated_cost_usd, pricing_version
       FROM execution_metrics WHERE execution_id = $1`,
      [executionId]
    )
    return res.rows[0] ?? null
  }

  public async artifacts(executionId: string): Promise<ArtifactRow[]> {
    const res = await this.query<ArtifactRow>(
      `SELECT * FROM execution_artifacts WHERE execution_id = $1 ORDER BY created_at, id`,
      [executionId]
    )
    return res.rows
  }

  public async artifact(executionId: string, artifactId: string): Promise<ArtifactRow | null> {
    const res = await this.query<ArtifactRow>(
      `SELECT * FROM execution_artifacts WHERE execution_id = $1 AND id = $2`,
      [executionId, artifactId]
    )
    return res.rows[0] ?? null
  }

  // --------------------------------------------------------------- creation
  /** Serialises quota checks per user and per team for the transaction. */
  public async lockQuota(client: PoolClient, userId: string, teamId: string | null) {
    if (teamId) await client.query(`SELECT pg_advisory_xact_lock(hashtext('exec-team:' || $1))`, [teamId])
    await client.query(`SELECT pg_advisory_xact_lock(hashtext('exec-user:' || $1))`, [userId])
  }

  public async countActive(client: PoolClient, userId: string, teamId: string | null) {
    const res = await client.query<{ user_active: number; team_active: number }>(
      `SELECT
         (SELECT COUNT(*) FROM executions
           WHERE user_id = $1 AND status IN ('queued','pending','running'))::int AS user_active,
         (SELECT COUNT(*) FROM executions e JOIN workspaces w ON w.id = e.workspace_id
           WHERE $2::uuid IS NOT NULL AND w.team_id = $2::uuid
             AND e.status IN ('queued','pending','running'))::int AS team_active`,
      [userId, teamId]
    )
    return res.rows[0] ?? { user_active: 0, team_active: 0 }
  }

  public async insert(client: PoolClient, x: InsertExecution): Promise<string> {
    const res = await client.query<{ id: string }>(
      `INSERT INTO executions (
         agent_id, agent_version_id, user_id, workspace_id, status, mode, trigger_source,
         execution_type, input, run_config, limits, input_size_bytes, max_attempts,
         idempotency_key, request_fingerprint, input_tokens, output_tokens, total_tokens)
       VALUES ($1, $2, $3, $4, 'queued', $5, 'playground', 'agent_chat', $6, $7, $8, $9, $10, $11, $12, 0, 0, 0)
       RETURNING id`,
      [
        x.agentId,
        x.versionId,
        x.userId,
        x.workspaceId,
        x.mode,
        JSON.stringify(x.input),
        JSON.stringify(x.runConfig),
        JSON.stringify(x.limits),
        x.inputSizeBytes,
        x.maxAttempts,
        x.idempotencyKey,
        x.fingerprint,
      ]
    )
    return res.rows[0]!.id
  }

  public async audit(
    client: PoolClient,
    entry: { actorUserId: string; teamId: string | null; action: string; executionId: string; metadata?: unknown }
  ) {
    await client.query(
      `INSERT INTO audit_logs (actor_user_id, team_id, action, resource_type, resource_id, metadata)
       VALUES ($1, $2, $3, 'execution', $4, $5::jsonb)`,
      [entry.actorUserId, entry.teamId, entry.action, entry.executionId, JSON.stringify(entry.metadata ?? {})]
    )
  }

  // ----------------------------------------------------------- cancellation
  public async lockRow(client: PoolClient, id: string) {
    const res = await client.query<{ status: ExecutionStatus; cancel_requested_at: string | null }>(
      `SELECT status, cancel_requested_at FROM executions WHERE id = $1 FOR UPDATE`,
      [id]
    )
    return res.rows[0] ?? null
  }

  /** queued -> cancelled. The worker's claim requires `queued`, so it never starts. */
  public async cancelQueued(client: PoolClient, id: string, userId: string): Promise<boolean> {
    const res = await client.query(
      `UPDATE executions
       SET status = 'cancelled', cancel_requested_at = NOW(), cancel_requested_by = $2,
           completed_at = NOW(), error_code = 'EXECUTION_CANCELLED',
           error_message = 'Cancelled before it started', updated_at = NOW()
       WHERE id = $1 AND status = 'queued'`,
      [id, userId]
    )
    return (res.rowCount ?? 0) > 0
  }

  public async requestCancel(client: PoolClient, id: string, userId: string): Promise<boolean> {
    const res = await client.query(
      `UPDATE executions
       SET cancel_requested_at = COALESCE(cancel_requested_at, NOW()),
           cancel_requested_by = COALESCE(cancel_requested_by, $2), updated_at = NOW()
       WHERE id = $1 AND status IN ('pending', 'running')`,
      [id, userId]
    )
    return (res.rowCount ?? 0) > 0
  }

  // ------------------------------------------------------------ queue health
  /** Platform-wide aggregate counts for operators. Contains no ids or user data. */
  public async queueStats(): Promise<{
    queued: number
    dueQueued: number
    pending: number
    running: number
    liveLeases: number
    expiredLeases: number
    oldestDueQueuedSeconds: number | null
  }> {
    const res = await this.query<Record<string, string | null>>(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'queued') AS queued,
         COUNT(*) FILTER (WHERE status = 'queued' AND available_at <= NOW()) AS due_queued,
         COUNT(*) FILTER (WHERE status = 'pending') AS pending,
         COUNT(*) FILTER (WHERE status = 'running') AS running,
         COUNT(*) FILTER (WHERE status IN ('pending', 'running') AND lease_expires_at > NOW()) AS live_leases,
         COUNT(*) FILTER (WHERE status IN ('pending', 'running') AND (lease_expires_at IS NULL OR lease_expires_at <= NOW())) AS expired_leases,
         EXTRACT(EPOCH FROM (NOW() - MIN(available_at) FILTER (WHERE status = 'queued' AND available_at <= NOW()))) AS oldest_due
       FROM executions
       WHERE status IN ('queued', 'pending', 'running')`
    )
    const r = res.rows[0] ?? {}
    const n = (v: string | null | undefined) => Number(v ?? 0)
    return {
      queued: n(r.queued),
      dueQueued: n(r.due_queued),
      pending: n(r.pending),
      running: n(r.running),
      liveLeases: n(r.live_leases),
      expiredLeases: n(r.expired_leases),
      oldestDueQueuedSeconds: r.oldest_due === null || r.oldest_due === undefined ? null : Math.round(Number(r.oldest_due)),
    }
  }

  // ------------------------------------------------------------ worker side
  /**
   * Atomic claim: only one worker can move a due `queued` row to `pending`.
   * Duplicate queue deliveries, cancelled or not-yet-due rows claim nothing.
   */
  public async claim(id: string, workerId: string, leaseMs: number): Promise<ExecutionRow | null> {
    const res = await this.query<{ id: string }>(
      `UPDATE executions
       SET status = 'pending', worker_id = $2, attempts = attempts + 1, claimed_at = NOW(),
           lease_expires_at = NOW() + ($3::int * INTERVAL '1 millisecond'),
           queue_wait_ms = COALESCE(queue_wait_ms,
             (EXTRACT(EPOCH FROM (NOW() - created_at)) * 1000)::int),
           updated_at = NOW()
       WHERE id = $1 AND status = 'queued' AND available_at <= NOW() AND cancel_requested_at IS NULL
       RETURNING id`,
      [id, workerId, leaseMs]
    )
    if (!res.rows[0]) return null
    return this.findById(id)
  }

  public async markRunning(id: string, workerId: string, leaseMs: number): Promise<boolean> {
    const res = await this.query(
      `UPDATE executions
       SET status = 'running', started_at = NOW(),
           lease_expires_at = NOW() + ($3::int * INTERVAL '1 millisecond'), updated_at = NOW()
       WHERE id = $1 AND status = 'pending' AND worker_id = $2`,
      [id, workerId, leaseMs]
    )
    return (res.rowCount ?? 0) > 0
  }

  /** Extends the lease. Returns the cancel flag, or null when the worker lost the row. */
  public async heartbeat(id: string, workerId: string, leaseMs: number) {
    const res = await this.query<{ cancel_requested_at: string | null }>(
      `UPDATE executions
       SET lease_expires_at = NOW() + ($3::int * INTERVAL '1 millisecond')
       WHERE id = $1 AND worker_id = $2 AND status IN ('pending', 'running')
       RETURNING cancel_requested_at`,
      [id, workerId, leaseMs]
    )
    return res.rows[0] ?? null
  }

  /** pending -> queued with backoff (pre-engine failure only). */
  public async scheduleRetry(id: string, workerId: string, delayMs: number, reason: string) {
    const res = await this.query(
      `UPDATE executions
       SET status = 'queued', worker_id = NULL, lease_expires_at = NULL, claimed_at = NULL,
           available_at = NOW() + ($3::int * INTERVAL '1 millisecond'),
           error_code = $4, updated_at = NOW()
       WHERE id = $1 AND status = 'pending' AND worker_id = $2 AND attempts < max_attempts
         AND cancel_requested_at IS NULL`,
      [id, workerId, delayMs, reason]
    )
    return (res.rowCount ?? 0) > 0
  }

  /**
   * Moves an active row to a terminal state exactly once. `workerId` null is
   * used by the reaper (row already verified as lease-expired). Returns false
   * if another actor finished it first — the caller then does nothing more,
   * so duplicate deliveries cannot write duplicate results.
   */
  public async finish(
    client: PoolClient,
    id: string,
    workerId: string | null,
    u: FinishUpdate
  ): Promise<boolean> {
    const res = await client.query(
      `UPDATE executions
       SET status = $3, completed_at = NOW(),
           duration_ms = CASE WHEN started_at IS NULL THEN NULL
                         ELSE (EXTRACT(EPOCH FROM (NOW() - started_at)) * 1000)::int END,
           output = $4, error_code = $5, error_message = $6, error_details = $7,
           output_size_bytes = $8, step_count = COALESCE($9, step_count),
           tool_call_count = COALESCE($10, tool_call_count),
           lease_expires_at = NULL, updated_at = NOW()
       WHERE id = $1 AND status IN ('pending', 'running')
         AND ($2::varchar IS NULL OR worker_id = $2::varchar)`,
      [
        id,
        workerId,
        u.status,
        u.output ? JSON.stringify(u.output) : null,
        u.errorCode ?? null,
        u.errorMessage ?? null,
        u.errorDetails ? JSON.stringify(u.errorDetails) : null,
        u.outputSizeBytes ?? null,
        u.stepCount ?? null,
        u.toolCallCount ?? null,
      ]
    )
    if ((res.rowCount ?? 0) === 0) return false
    // Steps the engine never closed take the execution's outcome.
    const stepStatus = u.status === 'completed' ? 'failed' : u.status
    await client.query(
      `UPDATE execution_steps SET status = $2, completed_at = COALESCE(completed_at, NOW())
       WHERE execution_id = $1 AND status IN ('queued', 'running')`,
      [id, stepStatus]
    )
    if (u.status === 'completed') {
      await client.query(
        `UPDATE agents SET execution_count = execution_count + 1
         WHERE id = (SELECT agent_id FROM executions WHERE id = $1)`,
        [id]
      )
    }
    return true
  }

  public async upsertMetrics(client: PoolClient, id: string, m: MetricsInput) {
    const total = m.inputTokens !== null && m.outputTokens !== null ? m.inputTokens + m.outputTokens : null
    await client.query(
      `INSERT INTO execution_metrics (
         execution_id, duration_ms, queue_wait_ms, latency_ms, input_size_bytes, output_size_bytes,
         step_count, tool_call_count, input_tokens, output_tokens, total_tokens,
         model_provider, model_name, provider_simulated, model_call_count, requested_provider,
         requested_model, fallback_reason, credential_source)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
       ON CONFLICT (execution_id) DO UPDATE SET
         duration_ms = EXCLUDED.duration_ms, queue_wait_ms = EXCLUDED.queue_wait_ms,
         latency_ms = EXCLUDED.latency_ms, input_size_bytes = EXCLUDED.input_size_bytes,
         output_size_bytes = EXCLUDED.output_size_bytes, step_count = EXCLUDED.step_count,
         tool_call_count = EXCLUDED.tool_call_count, input_tokens = EXCLUDED.input_tokens,
         output_tokens = EXCLUDED.output_tokens, total_tokens = EXCLUDED.total_tokens,
         model_provider = EXCLUDED.model_provider, model_name = EXCLUDED.model_name,
         provider_simulated = EXCLUDED.provider_simulated, model_call_count = EXCLUDED.model_call_count,
         requested_provider = EXCLUDED.requested_provider, requested_model = EXCLUDED.requested_model,
         fallback_reason = EXCLUDED.fallback_reason, credential_source = EXCLUDED.credential_source`,
      [
        id,
        m.durationMs,
        m.queueWaitMs,
        m.latencyMs,
        m.inputSizeBytes,
        m.outputSizeBytes,
        m.stepCount,
        m.toolCallCount,
        m.inputTokens,
        m.outputTokens,
        total,
        m.modelProvider,
        m.modelName,
        m.providerSimulated,
        m.modelCallCount ?? null,
        m.requestedProvider ?? null,
        m.requestedModel ?? null,
        m.fallbackReason ?? null,
        m.credentialSource ?? null,
      ]
    )
  }

  public async startStep(id: string, index: number, name: string, type: string): Promise<string | null> {
    const res = await this.query<{ id: string }>(
      `INSERT INTO execution_steps (execution_id, step_index, step_name, step_type, status, started_at)
       VALUES ($1, $2, $3, $4, 'running', NOW())
       ON CONFLICT (execution_id, step_index) DO NOTHING
       RETURNING id`,
      [id, index, name.slice(0, 120), type.slice(0, 48)]
    )
    if (res.rows[0]) return res.rows[0].id
    const existing = await this.query<{ id: string }>(
      `SELECT id FROM execution_steps WHERE execution_id = $1 AND step_index = $2`,
      [id, index]
    )
    return existing.rows[0]?.id ?? null
  }

  public async finishStep(
    id: string,
    index: number,
    status: string,
    durationMs: number | null,
    metadata: Record<string, unknown>,
    errorMessage: string | null
  ) {
    await this.query(
      `UPDATE execution_steps
       SET status = $3, completed_at = NOW(), duration_ms = $4, metadata = $5, error_message = $6
       WHERE execution_id = $1 AND step_index = $2 AND status = 'running'`,
      [id, index, status, durationMs, JSON.stringify(metadata), errorMessage]
    )
  }

  /** Idempotent on (execution_id, seq): a replayed event is stored once. */
  public async insertLog(
    id: string,
    entry: {
      seq: number | null
      level: string
      eventType: string
      message: string
      metadata: Record<string, unknown>
      stepId: string | null
      retentionDays: number
    }
  ) {
    await this.query(
      `INSERT INTO execution_logs (execution_id, seq, level, event_type, message, metadata, step_id, retention_expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW() + ($8::int * INTERVAL '1 day'))
       ON CONFLICT (execution_id, seq) WHERE seq IS NOT NULL DO NOTHING`,
      [id, entry.seq, entry.level, entry.eventType.slice(0, 48), entry.message, JSON.stringify(entry.metadata), entry.stepId, entry.retentionDays]
    )
  }

  public async nextLocalSeq(id: string): Promise<number> {
    const res = await this.query<{ n: number }>(
      `SELECT COALESCE(MAX(seq), 0)::int AS n FROM execution_logs WHERE execution_id = $1`,
      [id]
    )
    return (res.rows[0]?.n ?? 0) + 1
  }

  public async insertArtifact(
    client: PoolClient,
    a: {
      executionId: string
      filename: string
      mimeType: string
      sizeBytes: number
      storageRef: string
      checksum: string
      retentionDays: number
    }
  ) {
    await client.query(
      `INSERT INTO execution_artifacts
         (execution_id, artifact_type, filename, mime_type, size_bytes, storage_ref, checksum_sha256, retention_expires_at)
       VALUES ($1, 'output', $2, $3, $4, $5, $6, NOW() + ($7::int * INTERVAL '1 day'))`,
      [a.executionId, a.filename, a.mimeType, a.sizeBytes, a.storageRef, a.checksum, a.retentionDays]
    )
  }

  // ------------------------------------------------------------ reaper side
  /** Due queued rows whose queue message may be missing (Redis down, retry due). */
  public async dueForEnqueue(requeueAfterMs: number, limit = 100): Promise<string[]> {
    const res = await this.query<{ id: string }>(
      `UPDATE executions SET updated_at = NOW()
       WHERE id IN (
         SELECT id FROM executions
         WHERE status = 'queued' AND available_at <= NOW()
           AND (updated_at < available_at OR updated_at < NOW() - ($1::int * INTERVAL '1 millisecond'))
         ORDER BY available_at
         LIMIT $2
         FOR UPDATE SKIP LOCKED)
       RETURNING id`,
      [requeueAfterMs, limit]
    )
    return res.rows.map((r) => r.id)
  }

  public async expiredLeases(limit = 50) {
    const res = await this.query<{
      id: string
      status: ExecutionStatus
      attempts: number
      max_attempts: number
      cancel_requested_at: string | null
    }>(
      `SELECT id, status, attempts, max_attempts, cancel_requested_at FROM executions
       WHERE status IN ('pending', 'running') AND lease_expires_at < NOW()
       ORDER BY lease_expires_at LIMIT $1`,
      [limit]
    )
    return res.rows
  }

  /** Lease-expired pending row back to the queue (the engine never confirmed a start). */
  public async requeueExpired(id: string): Promise<boolean> {
    const res = await this.query(
      `UPDATE executions
       SET status = 'queued', worker_id = NULL, lease_expires_at = NULL, claimed_at = NULL,
           available_at = NOW(), error_code = 'WORKER_LOST', updated_at = NOW() - INTERVAL '1 hour'
       WHERE id = $1 AND status = 'pending' AND lease_expires_at < NOW()
         AND attempts < max_attempts AND cancel_requested_at IS NULL`,
      [id]
    )
    return (res.rowCount ?? 0) > 0
  }

  public async lockExpired(client: PoolClient, id: string): Promise<boolean> {
    const res = await client.query(
      `SELECT 1 FROM executions WHERE id = $1 AND status IN ('pending','running')
         AND lease_expires_at < NOW() FOR UPDATE`,
      [id]
    )
    return (res.rowCount ?? 0) > 0
  }

  public async expiredArtifacts(limit = 200) {
    const res = await this.query<{ id: string; storage_ref: string }>(
      `SELECT id, storage_ref FROM execution_artifacts
       WHERE retention_expires_at IS NOT NULL AND retention_expires_at < NOW() LIMIT $1`,
      [limit]
    )
    return res.rows
  }

  public async deleteArtifact(id: string) {
    await this.query(`DELETE FROM execution_artifacts WHERE id = $1`, [id])
  }

  public async purgeExpiredLogs(limit = 1000): Promise<number> {
    const res = await this.query(
      `DELETE FROM execution_logs WHERE id IN (
         SELECT id FROM execution_logs
         WHERE retention_expires_at IS NOT NULL AND retention_expires_at < NOW() LIMIT $1)`,
      [limit]
    )
    return res.rowCount ?? 0
  }
}

export const executionsRepository = new ExecutionsRepository()
