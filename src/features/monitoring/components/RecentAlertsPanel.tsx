import { AlertTriangle, ArrowRight, Info } from 'lucide-react'
import { useMonitoringStore } from '@/features/monitoring/store/useMonitoringStore'
import { cn } from '@/lib/utils'

interface RecentAlertsPanelProps {
  onViewAllAlerts: () => void
}

export function RecentAlertsPanel({ onViewAllAlerts }: RecentAlertsPanelProps) {
  const alerts = useMonitoringStore((s) => s.alerts)
  const items = alerts.slice(0, 4)

  return (
    <section
      aria-label="Recent Errors and Alerts"
      className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
    >
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <AlertTriangle className="h-4 w-4" />
          </span>
          <h2 className="font-display text-base font-bold text-ink">
            Recent Errors & Alerts
          </h2>
        </div>

        <button
          type="button"
          onClick={onViewAllAlerts}
          className="inline-flex items-center gap-1 text-xs font-semibold text-forge hover:underline cursor-pointer"
        >
          <span>View All Alerts</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="divide-y divide-slate-100">
        {items.map((alert) => {
          const isWarn =
            alert.severity === 'Medium' ||
            alert.severity === 'High' ||
            alert.severity === 'Critical'
          return (
            <div
              key={alert.id}
              className="flex items-center justify-between gap-3 py-2.5 text-xs"
            >
              <div className="flex min-w-0 items-start gap-2.5">
                {isWarn ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                ) : (
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-forge" />
                )}
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">
                    {alert.errorType}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {alert.description}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="text-xs text-slate-400">
                  {alert.timestamp}
                </span>
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-xs font-semibold',
                    isWarn
                      ? 'bg-amber-50 text-amber-700'
                      : 'bg-emerald-50 text-forge'
                  )}
                >
                  {isWarn ? 'Warning' : 'Info'}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
