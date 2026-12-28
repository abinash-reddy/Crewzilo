import type { ArtifactRow, ExecutionRow, LogRow, MetricsRow, StepRow } from './executions.types.js'

const iso = (v: string | Date | null | undefined) => (v ? new Date(v).toISOString() : null)

/**
 * Public execution shape. Never includes the frozen run configuration
 * (system prompt, model config), worker identity, lease or fingerprint.
 */
export function toExecutionDto(row: ExecutionRow) {
  const output = row.output as
    | { text?: string; format?: string; truncated?: boolean; provider?: Record<string, unknown>; unavailableTools?: string[] }
    | null
  return {
    id: row.id,
    status: row.status,
    mode: row.mode,
    executionType: row.execution_type,
    triggerSource: row.trigger_source,
    agent: { id: row.agent_id, name: row.agent_name },
    version: row.agent_version_id ? { id: row.agent_version_id, versionNumber: row.version_number } : null,
    startedBy: { id: row.user_id, username: row.user_username },
    workspace: row.workspace_id ? { id: row.workspace_id, name: row.workspace_name } : null,
    input: row.input,
    output: output
      ? {
          text: output.text ?? '',
          format: output.format ?? 'text',
          truncated: output.truncated === true,
          provider: output.provider ?? null,
          unavailableTools: output.unavailableTools ?? [],
        }
      : null,
    error: row.error_code && row.status !== 'completed' && row.status !== 'queued'
      ? { code: row.error_code, message: row.error_message, details: row.error_details ?? null }
      : null,
    limits: row.limits,
    attempts: row.attempts,
    maxAttempts: row.max_attempts,
    cancelRequested: row.cancel_requested_at !== null,
    stepCount: row.step_count,
    toolCallCount: row.tool_call_count,
    durationMs: row.duration_ms,
    queueWaitMs: row.queue_wait_ms,
    createdAt: iso(row.created_at),
    startedAt: iso(row.started_at),
    completedAt: iso(row.completed_at),
    updatedAt: iso(row.updated_at),
  }
}
export type ExecutionDto = ReturnType<typeof toExecutionDto>

export function toStepDto(s: StepRow) {
  return {
    id: s.id,
    index: s.step_index,
    name: s.step_name,
    type: s.step_type,
    status: s.status,
    startedAt: iso(s.started_at),
    completedAt: iso(s.completed_at),
    durationMs: s.duration_ms,
    metadata: s.metadata ?? {},
    error: s.error_message,
  }
}

export function toLogDto(l: LogRow) {
  return {
    id: l.id,
    seq: l.seq,
    level: l.level,
    event: l.event_type,
    message: l.message,
    metadata: l.metadata ?? {},
    stepId: l.step_id,
    loggedAt: iso(l.logged_at),
  }
}

/**
 * Only measured values. Tokens are null unless the provider reported them;
 * cost is never computed in this step; CPU/memory are null because the
 * engine cannot measure them per execution in-process.
 */
export function toMetricsDto(row: ExecutionRow, m: MetricsRow | null) {
  return {
    executionId: row.id,
    status: row.status,
    durationMs: m?.duration_ms ?? row.duration_ms,
    queueWaitMs: m?.queue_wait_ms ?? row.queue_wait_ms,
    engineLatencyMs: m?.latency_ms ?? null,
    inputSizeBytes: m?.input_size_bytes ?? row.input_size_bytes,
    outputSizeBytes: m?.output_size_bytes ?? row.output_size_bytes,
    stepCount: m?.step_count ?? row.step_count,
    toolCallCount: m?.tool_call_count ?? row.tool_call_count,
    tokens: {
      input: m?.input_tokens ?? null,
      output: m?.output_tokens ?? null,
      total: m?.total_tokens ?? null,
      reported: m?.input_tokens !== null && m?.input_tokens !== undefined,
    },
    provider: m
      ? {
          name: m.model_provider,
          model: m.model_name,
          simulated: m.provider_simulated,
          requestedProvider: m.requested_provider ?? null,
          requestedModel: m.requested_model ?? null,
          fallbackReason: m.fallback_reason ?? null,
          credentialSource: m.credential_source ?? null,
        }
      : null,
    modelCallCount: m?.model_call_count ?? null,
    cpuMs: null,
    memoryMb: null,
    // Only with verified pricing (none is configured yet); never estimated from guesses.
    cost:
      m?.estimated_cost_usd != null && m.pricing_version
        ? { estimatedUsd: Number(m.estimated_cost_usd), pricingVersion: m.pricing_version }
        : null,
  }
}

export function toArtifactDto(a: ArtifactRow) {
  return {
    id: a.id,
    executionId: a.execution_id,
    type: a.artifact_type,
    filename: a.filename,
    mimeType: a.mime_type,
    sizeBytes: Number(a.size_bytes),
    checksumSha256: a.checksum_sha256,
    expiresAt: iso(a.retention_expires_at),
    createdAt: iso(a.created_at),
    downloadPath: `/api/v1/executions/${a.execution_id}/artifacts/${a.id}/download`,
  }
}
