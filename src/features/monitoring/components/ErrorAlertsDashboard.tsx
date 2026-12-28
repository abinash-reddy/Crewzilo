import { useState } from 'react'
import { AlertTriangle, Check, Download, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useMonitoringStore } from '@/features/monitoring/store/useMonitoringStore'
import type {
  AlertSeverity,
  MonitoringAlert,
} from '@/features/monitoring/types/monitoringTypes'
import { cn } from '@/lib/utils'

export function ErrorAlertsDashboard({
  onFeedback,
}: {
  onFeedback?: (msg: string) => void
}) {
  const alerts = useMonitoringStore((s) => s.alerts)
  const acknowledgeAlert = useMonitoringStore((s) => s.acknowledgeAlert)
  const resolveAlert = useMonitoringStore((s) => s.resolveAlert)

  const [search, setSearch] = useState('')
  const [severity, setSeverity] = useState<'All' | AlertSeverity>('All')
  const [confirmCritical, setConfirmCritical] =
    useState<MonitoringAlert | null>(null)

  const filtered = alerts.filter((a) => {
    if (severity !== 'All' && a.severity !== severity) return false
    if (
      search.trim() &&
      !a.agent.toLowerCase().includes(search.trim().toLowerCase()) &&
      !a.errorType.toLowerCase().includes(search.trim().toLowerCase())
    ) {
      return false
    }
    return true
  })

  const criticalCount = alerts.filter((a) => a.severity === 'Critical').length
  const resolvedCount = alerts.filter((a) => a.status === 'Resolved').length

  const handleExport = () => {
    const header = 'ID,Agent,Error Type,Severity,Status,Timestamp\n'
    const body = filtered
      .map(
        (a) =>
          `"${a.id}","${a.agent}","${a.errorType}","${a.severity}","${a.status}","${a.timestamp}"`
      )
      .join('\n')
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'agentforge-alerts-demo.csv'
    link.click()
    URL.revokeObjectURL(url)
    onFeedback?.('Exported alerts CSV (Demo).')
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Total Alerts', String(alerts.length)],
          ['Critical Alerts', String(criticalCount)],
          ['Open / Ack', String(alerts.length - resolvedCount)],
          ['Resolved', String(resolvedCount)],
        ].map(([label, val]) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card"
          >
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p className="mt-1 font-display text-lg font-bold text-ink">
              {val}
            </p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-ink">
              Error & Alert Monitoring (Demo)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search alerts..."
                className="h-8 rounded-lg border border-slate-200 pl-8 pr-2.5 text-xs"
              />
            </div>

            <select
              value={severity}
              onChange={(e) =>
                setSeverity(e.target.value as 'All' | AlertSeverity)
              }
              aria-label="Filter by severity"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
            >
              <option value="All">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
              <option value="Informational">Informational</option>
            </select>

            <button
              type="button"
              onClick={handleExport}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
                <th className="py-2 pr-3">ID</th>
                <th className="py-2 pr-3">Agent</th>
                <th className="py-2 pr-3">Error Type</th>
                <th className="py-2 pr-3">Severity</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-3 font-mono text-xs text-slate-500">
                    {a.id}
                  </td>
                  <td className="py-2.5 pr-3 font-semibold text-ink">
                    {a.agent}
                  </td>
                  <td className="py-2.5 pr-3">
                    <p className="font-medium text-ink">{a.errorType}</p>
                    <p className="text-xs text-slate-500">
                      {a.description}
                    </p>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-xs font-semibold',
                        a.severity === 'Critical'
                          ? 'bg-rose-50 text-rose-600'
                          : a.severity === 'High' || a.severity === 'Medium'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-emerald-50 text-forge'
                      )}
                    >
                      {a.severity}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">{a.status}</td>
                  <td className="py-2.5 pr-3 text-slate-500">{a.timestamp}</td>
                  <td className="py-2.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {a.status === 'Open' && (
                        <button
                          type="button"
                          onClick={() => {
                            acknowledgeAlert(a.id)
                            onFeedback?.(`Acknowledged alert ${a.id} (Demo).`)
                          }}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:text-forge cursor-pointer"
                        >
                          Acknowledge
                        </button>
                      )}
                      {a.status !== 'Resolved' && (
                        <button
                          type="button"
                          onClick={() => {
                            if (a.severity === 'Critical') {
                              setConfirmCritical(a)
                            } else {
                              resolveAlert(a.id)
                              onFeedback?.(`Resolved alert ${a.id} (Demo).`)
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-forge-bright cursor-pointer"
                        >
                          <Check className="h-3 w-3" />
                          Resolve
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {confirmCritical && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Resolve Critical Alert"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="font-display text-base font-bold text-ink">
              Resolve Critical Alert {confirmCritical.id}?
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              Confirm marking this critical demonstration alert as resolved.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmCritical(null)}
                className="h-8 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => {
                  resolveAlert(confirmCritical.id)
                  onFeedback?.(
                    `Resolved critical alert ${confirmCritical.id} (Demo).`
                  )
                  setConfirmCritical(null)
                }}
                className="h-8 rounded-xl bg-forge-bright px-3 text-xs text-on-primary cursor-pointer"
              >
                Confirm Resolve
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
