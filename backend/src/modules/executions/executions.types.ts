export const EXECUTION_STATUSES = [
  'queued',
  'pending',
  'running',
  'completed',
  'failed',
  'cancelled',
  'timed_out',
] as const
export type ExecutionStatus = (typeof EXECUTION_STATUSES)[number]

export const ACTIVE_STATUSES: ExecutionStatus[] = ['queued', 'pending', 'running']
export const TERMINAL_STATUSES: ExecutionStatus[] = ['completed', 'failed', 'cancelled', 'timed_out']

export function isTerminal(status: string): boolean {
  return (TERMINAL_STATUSES as string[]).includes(status)
}

/**
 * Allowed lifecycle transitions. Terminal states have no exits, so a finished
 * execution can never go back to running. Every SQL transition is written as
 * `UPDATE … WHERE status IN (<allowed sources>)`, which makes this table the
 * contract and the database the enforcer.
 */
export const TRANSITIONS: Record<ExecutionStatus, ExecutionStatus[]> = {
  queued: ['pending', 'cancelled'],
  pending: ['running', 'queued', 'failed', 'cancelled', 'timed_out'],
  running: ['completed', 'failed', 'cancelled', 'timed_out'],
  completed: [],
  failed: [],
  cancelled: [],
  timed_out: [],
}

export interface ResolvedLimits {
  timeoutMs: number
  maxSteps: number
  maxToolCalls: number
  maxOutputChars: number
}

/** Agent configuration frozen at submission. Never returned by the API. */
export interface RunConfig {
  agent: { id: string; name: string }
  version: {
    id: string
    versionNumber: string
    systemPrompt: string
    modelConfig: {
      modelProvider: string
      modelVariant: string
      temperature?: number
      maxTokens?: number
      responseFormat?: string
      personality?: string
      knowledge?: string
    }
  }
  tools: { toolKey: string }[]
  /**
   * Resolved by the ModelRouter at submission (Step 7). Absent on older rows,
   * which the engine resolves from modelConfig. Never contains credentials.
   */
  routing?: {
    provider: string
    model: string
    fallback: { provider: string; model: string } | null
    /** Absent on rows written before the second backup existed. */
    secondFallback?: { provider: string; model: string } | null
    stream: boolean
    source: 'override' | 'agent' | 'default'
  }
}

export interface ExecutionInput {
  message: string
  context?: Record<string, unknown>
}

export interface ExecutionRow {
  id: string
  agent_id: string
  agent_name: string | null
  agent_version_id: string | null
  version_number: string | null
  user_id: string
  user_username: string | null
  workspace_id: string | null
  workspace_name: string | null
  team_id: string | null
  status: ExecutionStatus
  mode: 'release' | 'test'
  trigger_source: string
  execution_type: string
  input: ExecutionInput
  output: Record<string, unknown> | null
  limits: ResolvedLimits
  run_config: RunConfig
  error_code: string | null
  error_message: string | null
  error_details: Record<string, unknown> | null
  attempts: number
  max_attempts: number
  worker_id: string | null
  lease_expires_at: string | null
  available_at: string
  claimed_at: string | null
  cancel_requested_at: string | null
  started_at: string | null
  completed_at: string | null
  duration_ms: number | null
  input_size_bytes: number | null
  output_size_bytes: number | null
  step_count: number
  tool_call_count: number
  queue_wait_ms: number | null
  idempotency_key: string | null
  request_fingerprint: string | null
  created_at: string
  updated_at: string
}

export interface StepRow {
  id: string
  step_index: number
  step_name: string
  step_type: string
  status: string
  started_at: string | null
  completed_at: string | null
  duration_ms: number | null
  metadata: Record<string, unknown>
  error_message: string | null
}

export interface LogRow {
  id: string
  seq: number | null
  level: string
  event_type: string
  message: string
  metadata: Record<string, unknown>
  step_id: string | null
  logged_at: string
}

export interface MetricsRow {
  duration_ms: number | null
  queue_wait_ms: number | null
  latency_ms: number | null
  input_size_bytes: number | null
  output_size_bytes: number | null
  step_count: number | null
  tool_call_count: number | null
  input_tokens: number | null
  output_tokens: number | null
  total_tokens: number | null
  model_provider: string | null
  model_name: string | null
  provider_simulated: boolean
  cpu_ms: number | null
  memory_mb: number | null
  model_call_count?: number | null
  requested_provider?: string | null
  requested_model?: string | null
  fallback_reason?: string | null
  credential_source?: string | null
  estimated_cost_usd?: string | null
  pricing_version?: string | null
}

export interface ArtifactRow {
  id: string
  execution_id: string
  artifact_type: string
  filename: string
  mime_type: string | null
  size_bytes: string
  storage_ref: string
  checksum_sha256: string | null
  retention_expires_at: string | null
  created_at: string
}
