/**
 * Execution state for the Playground (one run at a time) and Monitoring
 * (history + one inspected run). Deliberately NOT persisted: execution input,
 * output and logs live on the server and are re-fetched; nothing private is
 * written to localStorage.
 */
import { create } from 'zustand'
import {
  describeExecutionError,
  executionsApi,
  isTerminalStatus,
  newIdempotencyKey,
  quoteFromError,
  type Execution,
  type ExecutionArtifact,
  type ExecutionLimits,
  type ExecutionLog,
  type ExecutionMetrics,
  type ExecutionStatus,
  type ExecutionStep,
  type ExecutionStreamEvent,
  type ModelCall,
  type RunPayment,
  type RunQuote,
} from '@/features/executions/api/executionsApi'
import type { PaginationMeta } from '@/features/auth/api/authorizedRequest'

const MAX_LOGS_KEPT = 2_000

export interface ExecutionDetail {
  execution: Execution | null
  steps: ExecutionStep[]
  logs: ExecutionLog[]
  nextAfterSeq: number
  metrics: ExecutionMetrics | null
  artifacts: ExecutionArtifact[]
  /** Per-call provider, model and usage (loaded once the run is finished, or streamed live). */
  modelCalls: ModelCall[]
  /** Live model output received over SSE before the final result is stored. */
  streamText: string
  error: string | null
}

const emptyDetail = (): ExecutionDetail => ({
  execution: null,
  steps: [],
  logs: [],
  nextAfterSeq: 0,
  metrics: null,
  artifacts: [],
  modelCalls: [],
  streamText: '',
  error: null,
})

/**
 * Refreshes one execution's detail incrementally: status + steps every time,
 * only NEW logs (cursor), and metrics/artifacts once it is terminal.
 */
export async function refreshDetail(executionId: string, current: ExecutionDetail): Promise<ExecutionDetail> {
  const [{ execution }, { steps }, logPage] = await Promise.all([
    executionsApi.get(executionId),
    executionsApi.steps(executionId),
    executionsApi.logs(executionId, { afterSeq: current.nextAfterSeq, limit: 500 }),
  ])
  const seen = new Set(current.logs.map((l) => l.id))
  const logs = [...current.logs, ...logPage.logs.filter((l) => !seen.has(l.id))].slice(-MAX_LOGS_KEPT)
  let { metrics, artifacts, modelCalls } = current
  if (isTerminalStatus(execution.status) && (!metrics || metrics.status !== execution.status)) {
    const [m, a, c] = await Promise.all([
      executionsApi.metrics(executionId),
      executionsApi.artifacts(executionId),
      executionsApi.modelCalls(executionId).catch(() => ({ modelCalls: current.modelCalls })),
    ])
    metrics = m.metrics
    artifacts = a.artifacts
    modelCalls = c.modelCalls
  }
  return {
    execution,
    steps,
    logs,
    nextAfterSeq: logPage.nextAfterSeq,
    metrics,
    artifacts,
    modelCalls,
    streamText: current.streamText,
    error: null,
  }
}

// ---------------------------------------------------------------------------
// Playground: one run
// ---------------------------------------------------------------------------
export interface RunInput {
  agentId: string
  versionId?: string
  message: string
  config?: Partial<ExecutionLimits>
  model?: { provider: string; model: string }
}

interface RunState extends ExecutionDetail {
  submitting: boolean
  submitError: string | null
  cancelling: boolean
  replayed: boolean
  /** True while the live SSE stream is connected. */
  streaming: boolean
  /** Set when the server answers 402: the run is waiting for the person to choose how to pay. */
  quote: RunQuote | null
  pending: RunInput | null
  submit: (input: RunInput) => Promise<Execution | null>
  /** Starts the waiting run with a payment. Throws so the pay dialog can show what went wrong. */
  payAndRun: (payment: RunPayment) => Promise<Execution>
  dismissQuote: () => void
  /** Applies one live stream event to the current run (ignored if a newer run replaced it). */
  applyStreamEvent: (executionId: string, event: ExecutionStreamEvent) => void
  setStreaming: (streaming: boolean) => void
  /** One polling tick; resolves false when the run is finished. */
  poll: () => Promise<boolean>
  cancel: () => Promise<void>
  reset: () => void
}

export const useExecutionRunStore = create<RunState>()((set, get) => ({
  ...emptyDetail(),
  submitting: false,
  submitError: null,
  cancelling: false,
  replayed: false,
  streaming: false,
  quote: null,
  pending: null,

  payAndRun: async (payment) => {
    const input = get().pending
    if (!input) throw new Error('There is no run waiting for payment.')
    const { execution, idempotentReplay } = await executionsApi.start({
      agentId: input.agentId,
      versionId: input.versionId,
      input: { message: input.message },
      config: input.config,
      model: input.model,
      payment,
      idempotencyKey: newIdempotencyKey(),
    })
    set({ ...emptyDetail(), execution, replayed: idempotentReplay, quote: null, pending: null, submitError: null })
    return execution
  },

  dismissQuote: () => set({ quote: null, pending: null }),

  submit: async (input) => {
    const { agentId, versionId, message, config, model } = input
    if (get().submitting) return null
    set({ ...emptyDetail(), submitting: true, submitError: null, replayed: false, quote: null, pending: null })
    try {
      const { execution, idempotentReplay } = await executionsApi.start({
        agentId,
        versionId,
        input: { message },
        config,
        model,
        idempotencyKey: newIdempotencyKey(),
      })
      set({ execution, submitting: false, replayed: idempotentReplay })
      return execution
    } catch (err) {
      const quote = quoteFromError(err)
      if (quote) {
        set({ submitting: false, quote, pending: input })
        return null
      }
      set({ submitting: false, submitError: describeExecutionError(err, 'Could not start the execution') })
      return null
    }
  },

  poll: async () => {
    const id = get().execution?.id
    if (!id) return false
    try {
      const next = await refreshDetail(id, get())
      if (get().execution?.id !== id) return false // a newer run replaced this one
      // Keep stream data that arrived while this request was in flight.
      const latest = get()
      set({
        ...next,
        streamText: latest.streamText,
        modelCalls: next.modelCalls.length >= latest.modelCalls.length ? next.modelCalls : latest.modelCalls,
      })
      return !isTerminalStatus(next.execution!.status)
    } catch (err) {
      set({ error: describeExecutionError(err, 'Could not refresh the execution') })
      throw err
    }
  },

  cancel: async () => {
    const id = get().execution?.id
    if (!id || get().cancelling) return
    set({ cancelling: true })
    try {
      const { execution } = await executionsApi.cancel(id)
      set({ execution, cancelling: false })
    } catch (err) {
      set({ cancelling: false, error: describeExecutionError(err, 'Could not cancel the execution') })
    }
  },

  applyStreamEvent: (executionId, ev) => {
    const state = get()
    if (state.execution?.id !== executionId) return
    if (ev.event === 'delta') {
      set({ streamText: (state.streamText + ev.data.text).slice(-200_000) })
    } else if (ev.event === 'model_call') {
      if (!state.modelCalls.some((c) => c.callIndex === ev.data.call.callIndex)) {
        set({ modelCalls: [...state.modelCalls, ev.data.call].sort((a, b) => a.callIndex - b.callIndex) })
      }
    } else if (ev.event === 'status' || ev.event === 'snapshot') {
      // Never move a finished run back to an active status.
      if (!isTerminalStatus(state.execution.status)) set({ execution: ev.data.execution })
    }
  },

  setStreaming: (streaming) => set({ streaming }),

  reset: () =>
    set({
      ...emptyDetail(),
      submitting: false,
      submitError: null,
      cancelling: false,
      replayed: false,
      streaming: false,
      quote: null,
      pending: null,
    }),
}))

// ---------------------------------------------------------------------------
// Monitoring: history + inspected run
// ---------------------------------------------------------------------------
export interface MonitorFilters {
  status: ExecutionStatus[]
  agentId: string
}

interface MonitorState {
  items: Execution[]
  meta: PaginationMeta | null
  scope: 'own' | 'workspace'
  page: number
  filters: MonitorFilters
  loading: boolean
  listError: string | null
  selectedId: string | null
  detail: ExecutionDetail
  cancellingId: string | null
  notice: string | null
  loadList: (opts?: { silent?: boolean }) => Promise<boolean>
  setPage: (page: number) => void
  setFilters: (patch: Partial<MonitorFilters>) => void
  select: (executionId: string | null) => void
  pollDetail: () => Promise<boolean>
  cancel: (executionId: string) => Promise<void>
  clearNotice: () => void
}

export const PAGE_SIZE = 15

export const useExecutionMonitorStore = create<MonitorState>()((set, get) => ({
  items: [],
  meta: null,
  scope: 'own',
  page: 1,
  filters: { status: [], agentId: '' },
  loading: false,
  listError: null,
  selectedId: null,
  detail: emptyDetail(),
  cancellingId: null,
  notice: null,

  /** Loads the current page; resolves true while any listed run is still active. */
  loadList: async ({ silent = false } = {}) => {
    const { page, filters } = get()
    if (!silent) set({ loading: true, listError: null })
    try {
      const result = await executionsApi.list({
        page,
        limit: PAGE_SIZE,
        status: filters.status,
        agentId: filters.agentId || undefined,
      })
      // Ignore a response for a page/filter the user already left.
      if (get().page !== page || get().filters !== filters) return false
      const meta = result.meta as PaginationMeta & { scope?: 'own' | 'workspace' }
      set({ items: result.items, meta, scope: meta.scope ?? 'own', loading: false, listError: null })
      return result.items.some((e) => !isTerminalStatus(e.status))
    } catch (err) {
      set({ loading: false, listError: describeExecutionError(err, 'Could not load executions') })
      if (silent) throw err
      return false
    }
  },

  setPage: (page) => {
    set({ page })
    void get().loadList()
  },

  setFilters: (patch) => {
    set({ filters: { ...get().filters, ...patch }, page: 1 })
    void get().loadList()
  },

  select: (executionId) => {
    set({ selectedId: executionId, detail: emptyDetail() })
    if (executionId) void get().pollDetail().catch(() => undefined)
  },

  pollDetail: async () => {
    const id = get().selectedId
    if (!id) return false
    try {
      const next = await refreshDetail(id, get().detail)
      if (get().selectedId !== id) return false
      set({
        detail: next,
        // Keep the list row in step with the detail view.
        items: get().items.map((e) => (e.id === id ? next.execution! : e)),
      })
      return !isTerminalStatus(next.execution!.status)
    } catch (err) {
      if (get().selectedId === id) {
        set({ detail: { ...get().detail, error: describeExecutionError(err, 'Could not load execution details') } })
      }
      throw err
    }
  },

  cancel: async (executionId) => {
    if (get().cancellingId) return
    set({ cancellingId: executionId })
    try {
      const { execution, outcome } = await executionsApi.cancel(executionId)
      set({
        cancellingId: null,
        items: get().items.map((e) => (e.id === executionId ? execution : e)),
        detail: get().selectedId === executionId ? { ...get().detail, execution } : get().detail,
        notice: outcome === 'cancelled' ? 'Execution cancelled.' : 'Cancellation requested — the run will stop shortly.',
      })
    } catch (err) {
      set({ cancellingId: null, notice: describeExecutionError(err, 'Could not cancel the execution') })
    }
  },

  clearNotice: () => set({ notice: null }),
}))
