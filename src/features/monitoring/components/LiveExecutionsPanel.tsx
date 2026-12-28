import { useMemo, useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  FileText,
  Radio,
  RotateCcw,
  Search,
  XCircle,
} from 'lucide-react'
import { ExecutionDetailsDrawer } from '@/features/monitoring/components/ExecutionDetailsDrawer'
import { useMonitoringStore } from '@/features/monitoring/store/useMonitoringStore'
import type {
  ExecutionRecord,
  ExecutionStatus,
} from '@/features/monitoring/types/monitoringTypes'
import { cn } from '@/lib/utils'

interface LiveExecutionsPanelProps {
  compact?: boolean
  onViewAll?: () => void
  onInspectLogs?: () => void
  onFeedback?: (msg: string) => void
}

function statusPill(status: ExecutionStatus) {
  switch (status) {
    case 'Running':
      return 'bg-emerald-50 text-forge-bright'
    case 'Completed':
      return 'bg-teal-50 text-forge-bright'
    case 'Queued':
      return 'bg-emerald-50 text-forge'
    case 'Failed':
      return 'bg-rose-50 text-rose-600'
    case 'Cancelled':
      return 'bg-slate-100 text-slate-600'
  }
}

export function LiveExecutionsPanel({
  compact = false,
  onViewAll,
  onInspectLogs,
  onFeedback,
}: LiveExecutionsPanelProps) {
  const executions = useMonitoringStore((s) => s.executions)
  const cancelExecution = useMonitoringStore((s) => s.cancelExecution)
  const retryExecution = useMonitoringStore((s) => s.retryExecution)

  const [search, setSearch] = useState('')
  const [agentFilter, setAgentFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState<'All' | ExecutionStatus>(
    'All'
  )
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(5)
  const [drawerItem, setDrawerItem] = useState<ExecutionRecord | null>(null)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return executions.filter((e) => {
      if (agentFilter !== 'All' && e.agent !== agentFilter) return false
      if (statusFilter !== 'All' && e.status !== statusFilter) return false
      if (q) {
        const hit =
          e.id.toLowerCase().includes(q) ||
          e.agent.toLowerCase().includes(q) ||
          e.workflow.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [executions, agentFilter, statusFilter, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const rows = compact
    ? filtered.slice(0, 5)
    : filtered.slice((safePage - 1) * pageSize, safePage * pageSize)

  const handleExportCsv = () => {
    const header = 'Execution ID,Agent,Workflow,Model,Status,Duration,Tokens,Cost (ADA)\n'
    const body = filtered
      .map(
        (e) =>
          `"${e.id}","${e.agent}","${e.workflow}","${e.model}","${e.status}","${e.duration}","${e.tokensUsed}","${e.costAda.toFixed(4)}"`
      )
      .join('\n')
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'agentforge-demo-executions.csv'
    a.click()
    URL.revokeObjectURL(url)
    onFeedback?.('Exported filtered execution history CSV (Demo).')
  }

  return (
    <>
      <section
        aria-label="Live Executions"
        className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
      >
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
              <Radio className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-ink">
              Live Executions
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!compact && (
              <>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value)
                      setPage(1)
                    }}
                    placeholder="Search ID, agent..."
                    className="h-8 rounded-lg border border-slate-200 pl-8 pr-2.5 text-xs"
                  />
                </div>
                <select
                  value={agentFilter}
                  onChange={(e) => {
                    setAgentFilter(e.target.value)
                    setPage(1)
                  }}
                  aria-label="Filter by agent"
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
                >
                  <option value="All">All Agents</option>
                  <option value="CodeGen Pro">CodeGen Pro</option>
                  <option value="ResearchAI">ResearchAI</option>
                  <option value="MarketSense">MarketSense</option>
                  <option value="SupportBot">SupportBot</option>
                  <option value="DataAnalystAI">DataAnalystAI</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as 'All' | ExecutionStatus)
                    setPage(1)
                  }}
                  aria-label="Filter by status"
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
                >
                  <option value="All">All Statuses</option>
                  <option value="Running">Running</option>
                  <option value="Queued">Queued</option>
                  <option value="Completed">Completed</option>
                  <option value="Failed">Failed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:text-forge cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </button>
              </>
            )}

            {compact && onViewAll && (
              <button
                type="button"
                onClick={onViewAll}
                className="inline-flex items-center gap-1 text-xs font-semibold text-forge hover:underline cursor-pointer"
              >
                <span>View All Live</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[460px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-3">Agent</th>
                <th className="py-2 pr-3">Execution ID</th>
                {!compact && <th className="py-2 pr-3">Workflow / Model</th>}
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Duration</th>
                {!compact && <th className="py-2 pr-3">Tokens / Cost</th>}
                <th className="py-2 pr-3">Started At</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row, idx) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-2 text-slate-400">
                    {(safePage - 1) * pageSize + idx + 1}
                  </td>
                  <td className="py-2.5 pr-3 font-display font-bold text-ink">
                    {row.agent}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-xs text-slate-600">
                    {row.id}
                  </td>
                  {!compact && (
                    <td className="py-2.5 pr-3 text-slate-600">
                      <p className="font-medium text-ink">
                        {row.workflow}
                      </p>
                      <p className="text-xs text-slate-400">{row.model}</p>
                    </td>
                  )}
                  <td className="py-2.5 pr-3">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
                        statusPill(row.status)
                      )}
                    >
                      {row.status === 'Running' || row.status === 'Completed' ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : row.status === 'Failed' ? (
                        <XCircle className="h-3 w-3" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {row.status}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600">{row.duration}</td>
                  {!compact && (
                    <td className="py-2.5 pr-3 text-slate-600">
                      {row.tokensUsed.toLocaleString()} ·{' '}
                      {row.costAda.toFixed(4)} ADA
                    </td>
                  )}
                  <td className="py-2.5 pr-3 text-slate-500">
                    {row.startedAt}
                  </td>
                  <td className="py-2.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDrawerItem(row)}
                        title="View Details"
                        aria-label={`View details for ${row.id}`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-emerald-50 hover:text-forge cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      {onInspectLogs && (
                        <button
                          type="button"
                          onClick={onInspectLogs}
                          title="Inspect Logs"
                          aria-label={`Inspect logs for ${row.id}`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-emerald-50 hover:text-forge cursor-pointer"
                        >
                          <FileText className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {(row.status === 'Running' || row.status === 'Queued') && (
                        <button
                          type="button"
                          onClick={() => {
                            cancelExecution(row.id)
                            onFeedback?.(
                              `Simulated cancellation of ${row.id} (Demo).`
                            )
                          }}
                          title="Cancel Simulation"
                          aria-label={`Cancel ${row.id}`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {row.status === 'Failed' && (
                        <button
                          type="button"
                          onClick={() => {
                            retryExecution(row.id)
                            onFeedback?.(
                              `Simulated retry started for ${row.agent} (Demo).`
                            )
                          }}
                          title="Retry Simulation"
                          aria-label={`Retry ${row.id}`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-forge-bright hover:bg-teal-50 cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!compact && totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value))
                setPage(1)
              }}
              aria-label="Rows per page"
              className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-xs"
            >
              <option value={5}>5 / page</option>
              <option value={10}>10 / page</option>
            </select>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      <ExecutionDetailsDrawer
        execution={drawerItem}
        onClose={() => setDrawerItem(null)}
      />
    </>
  )
}
