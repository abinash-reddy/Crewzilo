import { useState } from 'react'
import { AlertTriangle, Archive, ArrowRight, Check, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useNotificationsStore } from '@/features/notifications/store/useNotificationsStore'
import type {
  CenterAlertItem,
  NotificationPriority,
} from '@/features/notifications/types/notificationTypes'
import { cn } from '@/lib/utils'

interface AlertsCenterPanelProps {
  compact?: boolean
  onViewAll?: () => void
  onFeedback?: (msg: string) => void
}

export function AlertsCenterPanel({
  compact = false,
  onViewAll,
  onFeedback,
}: AlertsCenterPanelProps) {
  const alerts = useNotificationsStore((s) => s.alerts)
  const acknowledgeAlert = useNotificationsStore((s) => s.acknowledgeAlert)
  const resolveAlert = useNotificationsStore((s) => s.resolveAlert)
  const archiveAlert = useNotificationsStore((s) => s.archiveAlert)

  const [search, setSearch] = useState('')
  const [sevFilter, setSevFilter] = useState<'All' | NotificationPriority>(
    'All'
  )
  const [confirmCritical, setConfirmCritical] =
    useState<CenterAlertItem | null>(null)

  const filtered = alerts.filter((a) => {
    if (a.status === 'Archived') return false
    if (sevFilter !== 'All' && a.severity !== sevFilter) return false
    if (
      search.trim() &&
      !a.title.toLowerCase().includes(search.trim().toLowerCase()) &&
      !a.agent.toLowerCase().includes(search.trim().toLowerCase())
    ) {
      return false
    }
    return true
  })

  const visible = compact ? filtered.slice(0, 4) : filtered

  return (
    <>
      <section
        aria-label={compact ? 'Recent Alerts' : 'Alerts Center'}
        className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
      >
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-ink">
              {compact ? 'Recent Alerts' : 'Alerts Center (Demo)'}
            </h2>
          </div>

          {compact && onViewAll ? (
            <button
              type="button"
              onClick={onViewAll}
              className="inline-flex items-center gap-1 text-xs font-semibold text-forge hover:underline cursor-pointer"
            >
              <span>View All</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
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
                value={sevFilter}
                onChange={(e) =>
                  setSevFilter(e.target.value as 'All' | NotificationPriority)
                }
                aria-label="Filter alerts by severity"
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
              >
                <option value="All">All Severities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Informational">Informational</option>
              </select>
            </div>
          )}
        </div>

        <div className="space-y-2.5 text-xs">
          {visible.map((a) => (
            <div
              key={a.id}
              className="flex flex-col justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/50 p-3 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className={cn(
                    'mt-0.5 h-4 w-4 shrink-0',
                    a.severity === 'Critical'
                      ? 'text-rose-500'
                      : a.severity === 'High' || a.severity === 'Medium'
                        ? 'text-amber-500'
                        : 'text-forge'
                  )}
                />
                <div>
                  <p className="font-semibold text-ink">{a.title}</p>
                  {!compact && (
                    <p className="mt-0.5 text-xs text-slate-500">
                      {a.agent} · {a.category} · {a.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="text-xs text-slate-400">
                  {a.timestamp}
                </span>
                {!compact && (
                  <>
                    <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 shadow-2xs">
                      {a.status}
                    </span>
                    {a.status === 'New' && (
                      <button
                        type="button"
                        onClick={() => {
                          acknowledgeAlert(a.id)
                          onFeedback?.(`Acknowledged ${a.id} (Demo).`)
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        Ack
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
                            onFeedback?.(`Resolved ${a.id} (Demo).`)
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-forge-bright cursor-pointer"
                      >
                        <Check className="h-3 w-3" />
                        Resolve
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        archiveAlert(a.id)
                        onFeedback?.(`Archived ${a.id} (Demo).`)
                      }}
                      aria-label={`Archive ${a.id}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <Archive className="h-3 w-3" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {confirmCritical && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Critical Alert Resolution"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="font-display text-base font-bold text-ink">
              Resolve Critical Alert {confirmCritical.id}?
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              Confirm marking this simulated critical alert as resolved.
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
    </>
  )
}
