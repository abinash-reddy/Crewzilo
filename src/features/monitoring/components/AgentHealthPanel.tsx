import { ArrowRight, CheckCircle2, HeartPulse, RefreshCw } from 'lucide-react'
import { useMonitoringStore } from '@/features/monitoring/store/useMonitoringStore'
import { cn } from '@/lib/utils'

interface AgentHealthPanelProps {
  compact?: boolean
  onViewHealth?: () => void
  onFeedback?: (msg: string) => void
}

export function AgentHealthPanel({
  compact = false,
  onViewHealth,
  onFeedback,
}: AgentHealthPanelProps) {
  const healthRecords = useMonitoringStore((s) => s.healthRecords)
  const simulateHealthCheck = useMonitoringStore((s) => s.simulateHealthCheck)

  return (
    <section
      aria-label="Agent Health Status"
      className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
    >
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
            <HeartPulse className="h-4 w-4" />
          </span>
          <h2 className="font-display text-base font-bold text-ink">
            Agent Health Status
          </h2>
        </div>

        {compact && onViewHealth && (
          <button
            type="button"
            onClick={onViewHealth}
            className="inline-flex items-center gap-1 text-xs font-semibold text-forge hover:underline cursor-pointer"
          >
            <span>View Health</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="space-y-3 text-xs">
        {healthRecords.map((item) => (
          <div
            key={item.id}
            className={cn(
              'rounded-xl border border-slate-100 bg-slate-50/40 p-2.5',
              compact && 'border-0 bg-transparent p-0'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-semibold text-ink">
                <CheckCircle2
                  className={cn(
                    'h-3.5 w-3.5 shrink-0',
                    item.status === 'Healthy'
                      ? 'text-forge-bright'
                      : 'text-amber-500'
                  )}
                />
                {item.agent}
              </span>

              <div className="flex items-center gap-2">
                {!compact && (
                  <span className="text-xs text-slate-500">
                    {item.avgLatencySec}s avg · {item.availability}
                  </span>
                )}
                <span className="font-display font-bold text-ink">
                  {item.healthScore}%
                </span>
                {!compact && (
                  <button
                    type="button"
                    onClick={() => {
                      simulateHealthCheck(item.id)
                      onFeedback?.(
                        `Simulated health check passed for ${item.agent} (Demo).`
                      )
                    }}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-forge cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Check
                  </button>
                )}
              </div>
            </div>

            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={cn(
                  'h-full rounded-full',
                  item.status === 'Healthy' ? 'bg-[#0F8A5F]' : 'bg-amber-400'
                )}
                style={{ width: `${item.healthScore}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
