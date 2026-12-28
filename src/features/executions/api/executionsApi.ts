/**
 * Typed client for the Step 6 execution runtime (/executions).
 * Shapes mirror backend/src/modules/executions/executions.dto.ts.
 * Nothing here is persisted in the browser: execution data always comes from
 * the server, and private agent configuration is never part of a response.
 */
import {
  ApiError,
  authorizedDownload,
  authorizedPaginatedRequest,
  authorizedRequest,
  authorizedStream,
  toQuery,
  type Paginated,
} from '@/features/auth/api/authorizedRequest'

export type ExecutionStatus = 'queued' | 'pending' | 'running' | 'completed' | 'failed' | 'cancelled' | 'timed_out'

export const EXECUTION_STATUSES: ExecutionStatus[] = [
  'queued',
  'pending',
  'running',
  'completed',
  'failed',
  'cancelled',
  'timed_out',
]

const TERMINAL: ExecutionStatus[] = ['completed', 'failed', 'cancelled', 'timed_out']

export const isTerminalStatus = (status: string): boolean => (TERMINAL as string[]).includes(status)
export const isActiveStatus = (status: string): boolean => !isTerminalStatus(status)

export const STATUS_LABELS: Record<ExecutionStatus, string> = {
  queued: 'Queued',
  pending: 'Starting',
  running: 'Running',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
  timed_out: 'Timed out',
}

export interface ExecutionLimits {
  timeoutMs: number
  maxSteps: number
  maxToolCalls: number
  maxOutputChars: number
}

export interface Execution {
  id: string
  status: ExecutionStatus
  mode: 'release' | 'test'
  executionType: string
  triggerSource: string
  agent: { id: string; name: string | null }
  version: { id: string; versionNumber: string | null } | null
  startedBy: { id: string; username: string | null }
  workspace: { id: string; name: string | null } | null
  input: { message: string; context?: Record<string, unknown> }
  output: {
    text: string
    format: string
    truncated: boolean
    provider: {
      name?: string
      model?: string
      simulated?: boolean
      credentialSource?: 'user' | 'server' | null
      requested?: { name?: string; model?: string } | null
      fallback?: ProviderFallback | null
    } | null
    unavailableTools: string[]
  } | null
  error: { code: string; message: string | null; details: Record<string, unknown> | null } | null
  limits: ExecutionLimits
  attempts: number
  maxAttempts: number
  cancelRequested: boolean
  stepCount: number
  toolCallCount: number
  durationMs: number | null
  queueWaitMs: number | null
  createdAt: string
  startedAt: string | null
  completedAt: string | null
  updatedAt: string
}

export interface ExecutionStep {
  id: string
  index: number
  name: string
  type: string
  status: string
  startedAt: string | null
  completedAt: string | null
  durationMs: number | null
  metadata: Record<string, unknown>
  error: string | null
}

export interface ExecutionLog {
  id: string
  seq: number | null
  level: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR'
  event: string
  message: string
  metadata: Record<string, unknown>
  stepId: string | null
  loggedAt: string
}

export interface ExecutionLogPage {
  logs: ExecutionLog[]
  nextAfterSeq: number
  hasMore: boolean
  executionStatus: ExecutionStatus
}

export interface ProviderFallback {
  fromProvider: string | null
  fromModel: string | null
  reason: string
  toProvider: string
  toModel: string
}

/** One provider call (tool loops, retries and fallback each add one). Usage is null when not reported. */
export interface ModelCall {
  callIndex: number
  turn: number | null
  attempt: number | null
  provider: string
  model: string
  requestedProvider: string | null
  requestedModel: string | null
  fallbackReason: string | null
  credentialSource: string | null
  simulated: boolean
  status: 'completed' | 'failed'
  errorCode: string | null
  inputTokens: number | null
  outputTokens: number | null
  totalTokens: number | null
  durationMs: number | null
  providerRequestId: string | null
  finishReason: string | null
  streamed: boolean
  estimatedCostUsd: number | null
  pricingVersion: string | null
}

/** Measured values only: tokens are null unless the provider reported them; cost only with verified pricing. */
export interface ExecutionMetrics {
  executionId: string
  status: ExecutionStatus
  durationMs: number | null
  queueWaitMs: number | null
  engineLatencyMs: number | null
  inputSizeBytes: number | null
  outputSizeBytes: number | null
  stepCount: number
  toolCallCount: number
  tokens: { input: number | null; output: number | null; total: number | null; reported: boolean }
  provider: {
    name: string | null
    model: string | null
    simulated: boolean
    requestedProvider?: string | null
    requestedModel?: string | null
    fallbackReason?: string | null
    credentialSource?: string | null
  } | null
  modelCallCount?: number | null
  cpuMs: null
  memoryMb: null
  cost: { estimatedUsd: number; pricingVersion: string } | null
}

export interface ExecutionArtifact {
  id: string
  executionId: string
  type: string
  filename: string
  mimeType: string | null
  sizeBytes: number
  checksumSha256: string | null
  expiresAt: string | null
  createdAt: string
  downloadPath: string
}

export interface ExecutionCapabilities {
  executionEnabled: boolean
  engineReachable: boolean
  supportedExecutionTypes: string[]
  supportedTools: string[]
  /** Registered tools that wait for a key on the server. Absent on older servers. */
  toolsNeedingSetup?: string[]
  providers: { openai: boolean; anthropic: boolean; gemini: boolean; nvidia?: boolean }
  providerMode: 'live' | 'mock' | null
  limits: {
    maxConcurrentPerUser: number
    maxConcurrentPerTeam: number
    defaultTimeoutMs: number
    maxTimeoutMs: number
    maxInputChars: number
    maxOutputChars: number
    maxSteps: number
    maxToolCalls: number
  }
}

export interface ExecutionSummary {
  scope: 'own' | 'workspace'
  total: number
  byStatus: Partial<Record<ExecutionStatus, number>>
  averageDurationMs: number | null
}

export interface StartExecutionInput {
  agentId: string
  versionId?: string
  input: { message: string; context?: Record<string, unknown> }
  config?: Partial<ExecutionLimits>
  /** Per-run model override (agent editors, or agents that allow it). */
  model?: { provider: string; model: string }
  /** How a priced run is paid for. Left out for free runs and for the agent's own editors. */
  payment?: RunPayment
  idempotencyKey?: string
}

export type RunPayment = { method: 'credits' } | { method: 'c402'; receiptId: string }

/** What the server asks for when a run of a priced agent is not paid yet (402 PAYMENT_REQUIRED). */
export interface RunQuote {
  agentId: string
  agentName: string
  resource: string
  priceAda: number
  priceLovelace: number
  pricePaise: number
  adaInrRate: number
  isTestnetRate: boolean
  methods: Array<'credits' | 'c402'>
}

/** What paid for a run, as the ledger records it. Null for free runs. */
export interface RunPaymentRecord {
  method: 'credits' | 'c402'
  currency: 'INR' | 'ADA'
  amountMinor: number
  status: 'held' | 'paid' | 'refunded'
  receiptId: string | null
  mode: string | null
}

/** The price quote inside a 402, or null when the error is something else. */
export function quoteFromError(err: unknown): RunQuote | null {
  if (!(err instanceof ApiError) || err.status !== 402 || err.code !== 'PAYMENT_REQUIRED') return null
  const d = err.details as Partial<RunQuote> | null
  if (!d || typeof d.agentId !== 'string' || typeof d.priceLovelace !== 'number' || typeof d.pricePaise !== 'number') return null
  return d as RunQuote
}

/** Events from GET /executions/:id/stream (see docs/AI_STREAMING.md). */
export type ExecutionStreamEvent =
  | { event: 'snapshot' | 'status' | 'done'; data: { execution: Execution } }
  | { event: 'delta'; data: { callIndex: number | null; text: string } }
  | { event: 'model_call'; data: { call: ModelCall } }
  | { event: 'log'; data: ExecutionLog }
  | { event: 'notice'; data: { code: string; message: string } }

export interface ListExecutionsParams {
  page?: number
  limit?: number
  status?: ExecutionStatus[]
  agentId?: string
  workspaceId?: string
}

/** Fresh idempotency key per user action, so a retried click cannot double-submit. */
export function newIdempotencyKey(): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  return `pg-${random}`
}

export const executionsApi = {
  /** GET /executions/capabilities — what the server can run (booleans and limits only). */
  capabilities() {
    return authorizedRequest<ExecutionCapabilities>('/executions/capabilities')
  },
  /** GET /executions/summary — real counts and average duration. */
  summary(workspaceId?: string) {
    return authorizedRequest<ExecutionSummary>(`/executions/summary${toQuery({ workspaceId })}`)
  },
  /** POST /executions — 202 queued, or 200 when the idempotency key replays an existing run. */
  start(input: StartExecutionInput) {
    const { idempotencyKey, ...body } = input
    return authorizedRequest<{ execution: Execution; idempotentReplay: boolean }>('/executions', {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(body),
    })
  },
  /** GET /executions */
  list(params: ListExecutionsParams = {}): Promise<Paginated<Execution>> {
    const { status, ...rest } = params
    return authorizedPaginatedRequest<Execution>(
      `/executions${toQuery({ limit: 20, ...rest, status: status?.length ? status.join(',') : undefined })}`
    )
  },
  get(executionId: string) {
    return authorizedRequest<{ execution: Execution }>(`/executions/${executionId}`)
  },
  /** GET /executions/:id/payment — what paid for this run; null when it was free. */
  payment(executionId: string) {
    return authorizedRequest<{ payment: RunPaymentRecord | null }>(`/executions/${executionId}/payment`)
  },
  cancel(executionId: string) {
    return authorizedRequest<{ execution: Execution; outcome: 'cancelled' | 'requested' }>(
      `/executions/${executionId}/cancel`,
      { method: 'POST' }
    )
  },
  logs(executionId: string, params: { afterSeq?: number; limit?: number } = {}) {
    return authorizedRequest<ExecutionLogPage>(`/executions/${executionId}/logs${toQuery(params)}`)
  },
  steps(executionId: string) {
    return authorizedRequest<{ steps: ExecutionStep[] }>(`/executions/${executionId}/steps`)
  },
  metrics(executionId: string) {
    return authorizedRequest<{ metrics: ExecutionMetrics }>(`/executions/${executionId}/metrics`)
  },
  modelCalls(executionId: string) {
    return authorizedRequest<{ modelCalls: ModelCall[] }>(`/executions/${executionId}/model-calls`)
  },
  /**
   * Follows an execution live. Resolves when the server sends `done` (exactly
   * once) or the stream ends. Aborting only stops listening; it never cancels the run.
   */
  async stream(executionId: string, onEvent: (e: ExecutionStreamEvent) => void, signal: AbortSignal): Promise<void> {
    const res = await authorizedStream(`/executions/${executionId}/stream`, signal)
    const reader = res.body!.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) return
        buffer += decoder.decode(value, { stream: true })
        let idx: number
        while ((idx = buffer.indexOf('\n\n')) >= 0) {
          const block = buffer.slice(0, idx)
          buffer = buffer.slice(idx + 2)
          let event = ''
          let data = ''
          for (const line of block.split('\n')) {
            if (line.startsWith('event: ')) event = line.slice(7)
            else if (line.startsWith('data: ')) data += line.slice(6)
          }
          if (!event || !data) continue // heartbeat comments
          try {
            onEvent({ event, data: JSON.parse(data) } as ExecutionStreamEvent)
          } catch {
            /* ignore malformed event */
          }
          if (event === 'done') return
        }
      }
    } finally {
      reader.cancel().catch(() => undefined)
    }
  },
  artifacts(executionId: string) {
    return authorizedRequest<{ artifacts: ExecutionArtifact[] }>(`/executions/${executionId}/artifacts`)
  },
  /** Downloads an artifact as a Blob (always served as an attachment, text types only). */
  downloadArtifact(executionId: string, artifactId: string) {
    return authorizedDownload(`/executions/${executionId}/artifacts/${artifactId}/download`)
  },
}

/** User-facing explanation for execution API errors (codes documented in docs/API_EXECUTIONS.md). */
export function describeExecutionError(err: unknown, fallback = 'Something went wrong'): string {
  if (!(err instanceof ApiError)) return err instanceof Error ? err.message || fallback : fallback
  const details = (err.details ?? {}) as {
    limits?: Record<string, { requested: number; maximum: number }>
    scope?: string
    limit?: number
    missing?: string[]
    fieldErrors?: Record<string, string[]>
  }
  switch (err.code) {
    case 'EXECUTION_DISABLED':
      return 'Agent execution is not enabled on this server yet (the engine is not configured).'
    case 'EXECUTION_QUOTA_EXCEEDED':
      return details.scope === 'team'
        ? `Your team has reached its limit of ${details.limit ?? ''} concurrent executions. Try again when one finishes.`
        : `You have reached your limit of ${details.limit ?? ''} concurrent executions. Wait for one to finish or cancel it.`
    case 'LIMIT_EXCEEDS_MAXIMUM': {
      const parts = Object.entries(details.limits ?? {}).map(([k, v]) => `${k} max ${v.maximum}`)
      return `A requested limit is above the server maximum${parts.length ? ` (${parts.join(', ')})` : ''}.`
    }
    case 'VERSION_NOT_EXECUTABLE':
      return details.missing?.length
        ? `This version cannot run yet. Missing: ${details.missing.join(', ')}.`
        : err.message
    case 'AGENT_NOT_PUBLISHED':
      return 'This agent is not published. Only its editors can run it (in test mode).'
    case 'NO_EXECUTABLE_VERSION':
      return 'This agent has no saved version yet. Save a version in Agent Builder first.'
    case 'AGENT_ARCHIVED':
      return 'Archived agents cannot be executed.'
    case 'EXECUTION_FORBIDDEN':
      return 'Your workspace role (Viewer) cannot run agents.'
    case 'IDEMPOTENCY_KEY_REUSED':
      return 'This request was already submitted with different input. Please submit again.'
    case 'MODEL_NOT_AVAILABLE':
    case 'PROVIDER_NOT_CONFIGURED':
    case 'PROVIDER_AUTHENTICATION_FAILED':
      return err.message
    case 'MODEL_OVERRIDE_FORBIDDEN':
      return 'This agent does not allow choosing a different model.'
    case 'EXECUTION_RATE_LIMITED':
      return 'Too many runs started in a short time. Wait a minute and try again.'
    case 'INSUFFICIENT_BALANCE':
      return 'You do not have enough credits for this run. Add credits and try again.'
    case 'RECEIPT_NOT_FOUND':
      return 'That payment receipt does not belong to this agent or this account.'
    case 'RECEIPT_ALREADY_USED':
      return 'That payment already paid for another run. Make a new payment for this one.'
    case 'RECEIPT_TOO_SMALL':
      return 'That payment is for less than the price of a run.'
    case 'RECEIPT_SIMULATED':
      return 'This server only accepts real on-chain payments.'
    default:
      if (details.fieldErrors) {
        const first = Object.entries(details.fieldErrors).find(([, v]) => v?.length)
        if (first) return `${err.message}: ${first[0]} — ${first[1][0]}`
      }
      return err.message || fallback
  }
}

/** Plain-language explanation of an execution's terminal error code. */
export function explainFailure(code: string | undefined | null): string | null {
  switch (code) {
    case 'PROVIDER_NOT_CONFIGURED':
      return 'The model provider for this agent has no API key configured on the server or in your account.'
    case 'UNSUPPORTED_PROVIDER':
      return 'This agent uses a provider the engine does not support (OpenAI, Anthropic, Gemini and NVIDIA are supported).'
    case 'MODEL_NOT_AVAILABLE':
    case 'UNSUPPORTED_MODEL':
      return 'The selected model is not available for this provider or account.'
    case 'INVALID_PROVIDER_CREDENTIAL':
    case 'PROVIDER_AUTHENTICATION_FAILED':
      return 'The provider rejected the API key. Check or replace it under API & Integrations.'
    case 'PROVIDER_QUOTA_EXHAUSTED':
      return 'The provider account has no credits or quota left.'
    case 'PROVIDER_RATE_LIMITED':
      return 'The provider rate limit was reached. Try again shortly.'
    case 'PROVIDER_UNAVAILABLE':
      return 'The provider was unavailable after retries.'
    case 'PROVIDER_TIMEOUT':
      return 'The provider did not respond in time. It was not retried, to avoid a duplicate billed request.'
    case 'MODEL_CONTEXT_LIMIT_EXCEEDED':
      return 'The request is larger than the model accepts.'
    case 'INVALID_MODEL_PARAMETERS':
      return 'The provider rejected the model parameters (for example temperature or max tokens).'
    case 'STREAM_INTERRUPTED':
      return 'The provider stream broke off mid-answer. A second try did not finish either.'
    case 'EMPTY_ANSWER':
      return 'The model returned no answer. Nothing was charged; please run it again.'
    case 'PROVIDER_REQUEST_FAILED':
      return 'The provider rejected the request.'
    case 'MOCK_PROVIDER_FORBIDDEN':
      return 'The mock provider is only available in development environments.'
    case 'EXECUTION_TIMEOUT':
      return 'The run exceeded its time limit.'
    case 'EXECUTION_CANCELLED':
      return 'The run was cancelled.'
    case 'ENGINE_UNAVAILABLE':
    case 'ENGINE_BUSY':
      return 'The execution engine was unavailable; the run was retried and then gave up.'
    case 'WORKER_LOST':
      return 'The worker running this execution stopped responding.'
    case 'STEP_LIMIT_EXCEEDED':
    case 'TOOL_CALL_LIMIT_EXCEEDED':
      return 'The run hit its step or tool-call limit.'
    default:
      return null
  }
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '—'
  if (ms < 1000) return `${ms} ms`
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`
  return `${Math.floor(ms / 60_000)}m ${Math.round((ms % 60_000) / 1000)}s`
}
