import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Copy,
  Download,
  FileText,
  Pause,
  Play,
  Search,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useMonitoringStore } from '@/features/monitoring/store/useMonitoringStore'
import type { ExecutionLogLevel } from '@/features/monitoring/types/monitoringTypes'
import { cn } from '@/lib/utils'

interface ExecutionLogViewerProps {
  compact?: boolean
  onFeedback?: (msg: string) => void
}

const SIMULATED_MESSAGES: {
  level: ExecutionLogLevel
  agent: string
  executionId: string
  message: string
}[] = [
  {
    level: 'INFO',
    agent: 'CodeGen Pro',
    executionId: 'EXE-8F29D4',
    message: 'Simulated tool call: ast_validator() completed',
  },
  {
    level: 'DEBUG',
    agent: 'ResearchAI',
    executionId: 'EXE-8F29D3',
    message: 'Simulated context window check: 2,410 tokens',
  },
  {
    level: 'SUCCESS',
    agent: 'SupportBot',
    executionId: 'EXE-8F29D1',
    message: 'Simulated execution completed (1.9s) - Success',
  },
  {
    level: 'WARN',
    agent: 'MarketSense',
    executionId: 'EXE-8F29D2',
    message: 'Simulated latency notice: 3.2s response time',
  },
]

function levelBadgeCls(level: ExecutionLogLevel) {
  switch (level) {
    case 'INFO':
      return 'bg-sky-500/20 text-sky-300'
    case 'DEBUG':
      return 'bg-emerald-500/20 text-emerald-300'
    case 'WARN':
      return 'bg-amber-500/20 text-amber-300'
    case 'ERROR':
      return 'bg-rose-500/20 text-rose-300'
    case 'SUCCESS':
      return 'bg-emerald-500/20 text-emerald-300'
  }
}

export function ExecutionLogViewer({
  compact = false,
  onFeedback,
}: ExecutionLogViewerProps) {
  const logs = useMonitoringStore((s) => s.logs)
  const realtimeEnabled = useMonitoringStore((s) => s.realtimeEnabled)
  const setRealtimeEnabled = useMonitoringStore((s) => s.setRealtimeEnabled)
  const appendSimulatedLog = useMonitoringStore((s) => s.appendSimulatedLog)
  const clearLogs = useMonitoringStore((s) => s.clearLogs)

  const [search, setSearch] = useState('')
  const [agentFilter, setAgentFilter] = useState('All')
  const [levelFilter, setLevelFilter] = useState<'All' | ExecutionLogLevel>(
    'All'
  )
  const [autoScroll, setAutoScroll] = useState(true)
  const [confirmClear, setConfirmClear] = useState(false)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const tickRef = useRef(0)

  useEffect(() => {
    if (!realtimeEnabled) return
    const interval = window.setInterval(() => {
      const sample =
        SIMULATED_MESSAGES[tickRef.current % SIMULATED_MESSAGES.length]
      tickRef.current += 1
      const now = new Date()
      const ts = now.toTimeString().slice(0, 8)
      appendSimulatedLog({
        timestamp: ts,
        ...sample,
      })
    }, 5500)
    return () => window.clearInterval(interval)
  }, [realtimeEnabled, appendSimulatedLog])

  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [logs.length, autoScroll])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return logs.filter((l) => {
      if (agentFilter !== 'All' && l.agent !== agentFilter) return false
      if (levelFilter !== 'All' && l.level !== levelFilter) return false
      if (q) {
        const hit =
          l.executionId.toLowerCase().includes(q) ||
          l.agent.toLowerCase().includes(q) ||
          l.message.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [logs, agentFilter, levelFilter, search])

  const visible = compact ? filtered.slice(-8) : filtered

  const infoCount = filtered.filter((l) => l.level === 'INFO').length
  const warnCount = filtered.filter((l) => l.level === 'WARN').length
  const errorCount = filtered.filter((l) => l.level === 'ERROR').length

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(
        filtered
          .map((l) => `[${l.timestamp}] [${l.level}] [${l.agent}] ${l.message}`)
          .join('\n')
      )
      onFeedback?.('Copied visible demo logs to clipboard.')
    } catch {
      // Ignore clipboard failures
    }
  }

  const handleExportCsv = () => {
    const header = 'Timestamp,Level,Agent,Execution ID,Message\n'
    const body = filtered
      .map(
        (l) =>
          `"${l.timestamp}","${l.level}","${l.agent}","${l.executionId}","${l.message}"`
      )
      .join('\n')
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'agentforge-execution-logs-demo.csv'
    a.click()
    URL.revokeObjectURL(url)
    onFeedback?.('Exported filtered execution logs CSV (Demo).')
  }

  return (
    <>
      <section
        aria-label="Execution Logs Console"
        className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
      >
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
              <FileText className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-ink">
              Execution Logs{' '}
              <span className="text-xs font-normal text-slate-400">
                (Simulated Stream)
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search logs (ID, agent, message)..."
                className="h-8 w-52 rounded-lg border border-slate-200 pl-8 pr-2.5 text-xs"
              />
            </div>

            <select
              value={agentFilter}
              onChange={(e) => setAgentFilter(e.target.value)}
              aria-label="Filter logs by agent"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
            >
              <option value="All">All Agents</option>
              <option value="CodeGen Pro">CodeGen Pro</option>
              <option value="ResearchAI">ResearchAI</option>
              <option value="MarketSense">MarketSense</option>
              <option value="SupportBot">SupportBot</option>
            </select>

            <select
              value={levelFilter}
              onChange={(e) =>
                setLevelFilter(e.target.value as 'All' | ExecutionLogLevel)
              }
              aria-label="Filter logs by level"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
            >
              <option value="All">All Levels</option>
              <option value="INFO">INFO</option>
              <option value="DEBUG">DEBUG</option>
              <option value="WARN">WARN</option>
              <option value="ERROR">ERROR</option>
              <option value="SUCCESS">SUCCESS</option>
            </select>

            <button
              type="button"
              onClick={() => setRealtimeEnabled(!realtimeEnabled)}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold cursor-pointer',
                realtimeEnabled
                  ? 'bg-emerald-50 text-forge-bright'
                  : 'bg-slate-100 text-slate-600'
              )}
            >
              {realtimeEnabled ? (
                <Pause className="h-3 w-3" />
              ) : (
                <Play className="h-3 w-3" />
              )}
              <span>{realtimeEnabled ? 'Live' : 'Paused'}</span>
            </button>

            {!compact && (
              <>
                <button
                  type="button"
                  onClick={() => setAutoScroll((a) => !a)}
                  className={cn(
                    'h-8 rounded-lg border px-2.5 text-xs font-medium cursor-pointer',
                    autoScroll
                      ? 'border-emerald-200 bg-emerald-50 text-forge'
                      : 'border-slate-200 text-slate-600'
                  )}
                >
                  Auto-scroll
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label="Copy logs"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  aria-label="Export logs CSV"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  aria-label="Clear logs"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-rose-500 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        <div
          ref={scrollRef}
          className={cn(
            'overflow-y-auto rounded-xl bg-ink p-4 font-mono text-xs text-slate-200',
            compact ? 'max-h-56' : 'max-h-96'
          )}
        >
          {visible.length === 0 ? (
            <p className="py-6 text-center text-slate-400">
              No simulated log entries match your filter.
            </p>
          ) : (
            <div className="space-y-1.5">
              {visible.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center gap-2 leading-relaxed"
                >
                  <span className="text-slate-400">[{log.timestamp}]</span>
                  <span
                    className={cn(
                      'inline-block w-16 rounded px-1.5 py-0.5 text-center text-xs font-bold',
                      levelBadgeCls(log.level)
                    )}
                  >
                    {log.level}
                  </span>
                  <span className="text-emerald-300">[{log.agent}]</span>
                  <span className="text-slate-100">{log.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                realtimeEnabled ? 'bg-forge-bright animate-pulse' : 'bg-slate-400'
              )}
            />
            {realtimeEnabled
              ? 'Streaming Simulated Demo Logs...'
              : 'Log stream paused'}
          </span>

          <div className="flex items-center gap-3 font-semibold">
            <span className="text-sky-600">INFO {infoCount}</span>
            <span className="text-amber-600">WARN {warnCount}</span>
            <span className="text-rose-600">ERROR {errorCount}</span>
          </div>
        </div>
      </section>

      {confirmClear && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Clear Logs"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="font-display text-base font-bold text-ink">
              Clear Visible Demo Logs?
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              Clears local simulated log entries from this session.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmClear(false)}
                className="h-8 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => {
                  clearLogs()
                  setConfirmClear(false)
                  onFeedback?.('Cleared local demo execution logs.')
                }}
                className="h-8 rounded-xl bg-rose-600 px-3 text-xs text-white cursor-pointer"
              >
                Clear Logs
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
