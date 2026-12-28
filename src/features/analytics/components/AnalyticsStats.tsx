import { CheckCircle2, Clock, Coins, Users, Zap } from 'lucide-react'
import { KPI_BY_RANGE } from '@/features/analytics/data/mockAnalyticsData'
import type { AnalyticsDateRange } from '@/features/analytics/types/analyticsTypes'

function MiniSparkline({ color }: { color: string }) {
  return (
    <svg
      viewBox="0 0 64 24"
      fill="none"
      className="h-6 w-14 shrink-0"
      aria-hidden="true"
    >
      <path
        d="M2 19C10 17 15 11 24 13C32 15 38 7 47 9C53 10 58 5 62 3"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function AnalyticsStats({
  dateRange,
}: {
  dateRange: AnalyticsDateRange
}) {
  const kpi = KPI_BY_RANGE[dateRange]
  const execDisplay =
    kpi.totalExecutionsK >= 1000
      ? `${(kpi.totalExecutionsK / 1000).toFixed(1)}M`
      : `${kpi.totalExecutionsK}K`

  const cards = [
    {
      id: 'execs',
      label: 'Total Executions',
      value: execDisplay,
      delta: `+${kpi.execDeltaPct}% vs prior (Demo)`,
      icon: Zap,
      iconClass: 'bg-emerald-50 border-emerald-100 text-forge',
      sparkColor: 'var(--primary)',
    },
    {
      id: 'users',
      label: 'Active Users',
      value: `${kpi.activeUsersK}K`,
      delta: `+${kpi.usersDeltaPct}% vs prior (Demo)`,
      icon: Users,
      iconClass: 'bg-emerald-50 border-emerald-100 text-emerald-600',
      sparkColor: 'var(--primary-bright)',
    },
    {
      id: 'success',
      label: 'Success Rate',
      value: `${kpi.successRatePct}%`,
      delta: `+${kpi.successDeltaPct}% vs prior (Demo)`,
      icon: CheckCircle2,
      iconClass: 'bg-emerald-50 border-emerald-100 text-forge',
      sparkColor: 'var(--primary)',
    },
    {
      id: 'cost',
      label: 'Total Cost (C402)',
      value: `${kpi.totalCostAda} ADA`,
      delta: `+${kpi.costDeltaPct}% vs prior (Demo)`,
      icon: Coins,
      iconClass: 'bg-teal-50 border-teal-100 text-forge-bright',
      sparkColor: 'var(--primary-bright)',
    },
    {
      id: 'latency',
      label: 'Avg. Response Time',
      value: `${kpi.avgResponseSec} s`,
      delta: `${kpi.responseImprovedPct}% faster (Demo)`,
      icon: Clock,
      iconClass: 'bg-emerald-50 border-emerald-100 text-forge',
      sparkColor: 'var(--primary)',
    },
  ]

  return (
    <section aria-label="KPI Metrics (Illustrative Demo Data)">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.id}
              className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${card.iconClass}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-500">
                      {card.label}
                    </p>
                    <p className="font-display text-lg font-bold text-ink">
                      {card.value}
                    </p>
                  </div>
                </div>
                <MiniSparkline color={card.sparkColor} />
              </div>
              <p className="mt-2.5 text-xs font-medium text-forge-bright">
                ↑ {card.delta}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
