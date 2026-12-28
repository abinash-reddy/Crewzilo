import { useCallback, useEffect, useMemo, useState } from 'react'
import { Loader2, RefreshCw, Square, X } from 'lucide-react'
import {
  EXECUTION_STATUSES,
  STATUS_LABELS,
  executionsApi,
  formatDuration,
  isTerminalStatus,
  type ExecutionStatus,
  type ExecutionSummary,
} from '@/features/executions/api/executionsApi'
import { ExecutionDetailView, ExecutionStatusBadge } from '@/features/executions/components/ExecutionDetailView'
import { RunPaymentNote } from '@/features/executions/components/RunPaymentNote'
import { usePolling } from '@/features/executions/hooks/usePolling'
import { useExecutionMonitorStore } from '@/features/executions/store/useExecutionStores'
import { cn } from '@/lib/utils'

function SummaryTiles({ summary }: { summary: ExecutionSummary | null }) {
  const tiles: [string, string][] = summary
    ? [
        ['Total runs', String(summary.total)],
        ['Active', String((summary.byStatus.queued ?? 0) + (summary.byStatus.pending ?? 0) + (summary.byStatus.running ?? 0))],
        ['Completed', String(summary.byStatus.completed ?? 0)],
        ['Failed / timed out', String((summary.byStatus.failed ?? 0) + (summary.byStatus.timed_out ?? 0))],
        ['Avg. duration', formatDuration(summary.averageDurationMs)],
      ]
    : []
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {summary === null
        ? Array.from({ length: 5 }, (_, i) => <div key={i} className="h-[62px] animate-pulse rounded-xl bg-slate-100" />)
        : tiles.map(([label, value]) => (
            <div key={label} className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-card">
              <p className="text-xs text-slate-500">{label}</p>
              <p className="text-lg font-bold text-ink">{value}</p>
            </div>
          ))}
    </div>
  )
}

/** Real execution history, filters, details, logs and cancellation (page 20, live mode). */
export function LiveExecutionMonitor() {
  const s = useExecutionMonitorStore()
  const { items, meta, page, filters, loading, listError, selectedId, detail, cancellingId, notice, loadList } = s
  const [summary, setSummary] = useState<ExecutionSummary | null>(null)

  const refreshSummary = useCallback(() => {
    executionsApi
      .summary()
      .then(setSummary)
      .catch(() => setSummary({ scope: 'own', total: 0, byStatus: {}, averageDurationMs: null }))
  }, [])

  useEffect(() => {
    void loadList()
    refreshSummary()
  }, [loadList, refreshSummary])

  const anyActive = items.some((e) => !isTerminalStatus(e.status))
  // Gentle list refresh only while something is in flight (5s growing to 30s).
  const listTick = useCallback(async () => {
    const stillActive = await loadList({ silent: true })
    if (!stillActive) refreshSummary()
    return stillActive
  }, [loadList, refreshSummary])
  usePolling(listTick, anyActive, { base: 5_000, max: 30_000 })

  const selectedActive = Boolean(detail.execution && !isTerminalStatus(detail.execution.status))
  usePolling(s.pollDetail, Boolean(selectedId) && (selectedActive || !detail.execution))

  const agentOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const e of items) map.set(e.agent.id, e.agent.name ?? e.agent.id)
    return [...map.entries()]
  }, [items])

  const toggleStatus = (status: ExecutionStatus) => {
    const next = filters.status.includes(status) ? filters.status.filter((x) => x !== status) : [...filters.status, status]
    s.setFilters({ status: next })
  }

  return (
    <div className="space-y-5">
      <SummaryTiles summary={summary} />

      {notice && (
        <div role="status" className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2 text-xs text-slate-700">
          <span>{notice}</span>
          <button type="button" onClick={s.clearNotice} className="font-semibold text-forge cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-start">
        <section className={cn('rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card', selectedId ? 'xl:col-span-7' : 'xl:col-span-12')}>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-sm font-bold text-ink">
              Execution history
              <span className="ml-2 text-xs font-normal text-slate-500">
                {s.scope === 'workspace' ? 'all workspace runs' : 'your runs'}
              </span>
            </h2>
            <select
              value={filters.agentId}
              onChange={(e) => s.setFilters({ agentId: e.target.value })}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
              aria-label="Filter by agent"
            >
              <option value="">All agents</option>
              {agentOptions.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                void loadList()
                refreshSummary()
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 hover:text-forge cursor-pointer"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} /> Refresh
            </button>
          </div>

          <div className="mb-3 flex flex-wrap gap-1.5">
            {EXECUTION_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => toggleStatus(status)}
                className={cn(
                  'rounded-full border px-2.5 py-0.5 text-xs font-semibold cursor-pointer',
                  filters.status.includes(status)
                    ? 'border-forge bg-forge text-on-primary'
                    : 'border-slate-200 text-slate-600 hover:border-emerald-200'
                )}
              >
                {STATUS_LABELS[status]}
              </button>
            ))}
          </div>

          {listError && <p className="mb-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{listError}</p>}

          {loading && items.length === 0 ? (
            <div className="flex items-center gap-2 py-10 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading executions…
            </div>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              {filters.status.length || filters.agentId
                ? 'No executions match these filters.'
                : 'No executions yet. Run an agent from the Agent Playground.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-xs">
                <thead className="text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="py-2 font-semibold">Agent</th>
                    <th className="font-semibold">Status</th>
                    <th className="font-semibold">Started by</th>
                    <th className="font-semibold">Created</th>
                    <th className="font-semibold">Duration</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {items.map((e) => (
                    <tr
                      key={e.id}
                      onClick={() => s.select(e.id)}
                      className={cn('cursor-pointer border-t border-slate-100 hover:bg-slate-50', selectedId === e.id && 'bg-emerald-50/60')}
                    >
                      <td className="py-2 pr-2">
                        <p className="font-semibold text-ink">{e.agent.name}</p>
                        <p className="font-mono text-xs text-slate-400">{e.id.slice(0, 8)} · {e.mode}</p>
                      </td>
                      <td><ExecutionStatusBadge status={e.status} /></td>
                      <td className="text-slate-600">{e.startedBy.username ?? '—'}</td>
                      <td className="text-slate-600">{new Date(e.createdAt).toLocaleString()}</td>
                      <td className="text-slate-600">{formatDuration(e.durationMs)}</td>
                      <td className="text-right">
                        {!isTerminalStatus(e.status) && (
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation()
                              void s.cancel(e.id)
                            }}
                            disabled={cancellingId === e.id || e.cancelRequested}
                            className="inline-flex h-7 items-center gap-1 rounded-lg border border-rose-200 px-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                          >
                            <Square className="h-3 w-3" /> {e.cancelRequested ? 'Cancelling' : 'Cancel'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {meta && meta.totalPages > 1 && (
            <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
              <span>
                Page {page} of {meta.totalPages} · {meta.total} runs
              </span>
              <div className="flex gap-2">
                <button type="button" disabled={page <= 1} onClick={() => s.setPage(page - 1)} className="rounded-lg border border-slate-200 px-2.5 py-1 disabled:opacity-40 cursor-pointer">
                  Previous
                </button>
                <button type="button" disabled={page >= meta.totalPages} onClick={() => s.setPage(page + 1)} className="rounded-lg border border-slate-200 px-2.5 py-1 disabled:opacity-40 cursor-pointer">
                  Next
                </button>
              </div>
            </div>
          )}
        </section>

        {selectedId && (
          <aside className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card xl:col-span-5">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-ink">{detail.execution?.agent.name ?? 'Execution'}</h3>
                <p className="truncate font-mono text-xs text-slate-400">{selectedId}</p>
                {detail.execution && (
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <ExecutionStatusBadge status={detail.execution.status} />
                    <span>attempt {detail.execution.attempts}/{detail.execution.maxAttempts}</span>
                    <span>queue {formatDuration(detail.execution.queueWaitMs)}</span>
                  </div>
                )}
              </div>
              <button type="button" onClick={() => s.select(null)} aria-label="Close details" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            {!detail.execution && !detail.error ? (
              <div className="flex items-center gap-2 py-8 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading details…
              </div>
            ) : (
              <>
                {detail.execution && (
                  <div className="mb-3 rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-xs text-slate-700">
                    <p className="mb-0.5 text-xs font-bold uppercase tracking-wide text-slate-500">Input</p>
                    <p className="whitespace-pre-wrap break-words">{detail.execution.input.message}</p>
                  </div>
                )}
                {detail.execution && (
                  <div className="mb-3 empty:hidden">
                    <RunPaymentNote executionId={detail.execution.id} status={detail.execution.status} />
                  </div>
                )}
                <ExecutionDetailView detail={detail} />
              </>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}
