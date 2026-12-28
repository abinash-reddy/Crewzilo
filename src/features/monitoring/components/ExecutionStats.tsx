import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Radio,
  XCircle,
  Zap,
} from 'lucide-react'
import { useMonitoringStore } from '@/features/monitoring/store/useMonitoringStore'

export function ExecutionStats() {
  const executions = useMonitoringStore((s) => s.executions)
  const activeCount = executions.filter(
    (e) => e.status === 'Running' || e.status === 'Queued'
  ).length

  const cards = [
    {
      label: 'Total Executions',
      value: '48.2K',
      sub: '+28% (30 days · Demo)',
      subColor: 'text-forge-bright',
      icon: Zap,
      iconBg: 'bg-emerald-50 text-forge',
    },
    {
      label: 'Success Rate',
      value: '99.1%',
      sub: '+0.4% (Demo)',
      subColor: 'text-forge-bright',
      icon: CheckCircle2,
      iconBg: 'bg-emerald-50 text-forge-bright',
    },
    {
      label: 'Failed Executions',
      value: '432',
      sub: '-12% (Demo)',
      subColor: 'text-forge-bright',
      icon: XCircle,
      iconBg: 'bg-rose-50 text-rose-500',
    },
    {
      label: 'Avg. Response Time',
      value: '2.4 s',
      sub: '-18% (Demo)',
      subColor: 'text-forge-bright',
      icon: Clock,
      iconBg: 'bg-emerald-50 text-forge',
    },
    {
      label: 'Active Executions',
      value: String(activeCount + 21),
      sub: 'Live (Demo)',
      subColor: 'text-forge-bright',
      icon: Radio,
      iconBg: 'bg-emerald-50 text-forge',
    },
    {
      label: 'Error Rate',
      value: '0.9%',
      sub: '-0.3% (Demo)',
      subColor: 'text-forge-bright',
      icon: AlertTriangle,
      iconBg: 'bg-rose-50 text-rose-500',
    },
  ]

  return (
    <section aria-label="Execution KPI Summary">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {card.label}
                  </p>
                  <p className="mt-1 font-display text-lg font-bold text-ink">
                    {card.value}
                  </p>
                  <p className={`mt-0.5 text-xs font-semibold ${card.subColor}`}>
                    {card.sub}
                  </p>
                </div>
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.iconBg}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
