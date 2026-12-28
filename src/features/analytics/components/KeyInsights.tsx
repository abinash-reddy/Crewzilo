import { Sparkles, TrendingUp, Users, Zap } from 'lucide-react'
import { KPI_BY_RANGE } from '@/features/analytics/data/mockAnalyticsData'
import type { AnalyticsDateRange } from '@/features/analytics/types/analyticsTypes'

export function KeyInsights({ dateRange }: { dateRange: AnalyticsDateRange }) {
  const kpi = KPI_BY_RANGE[dateRange]

  const insights = [
    {
      title: `Executions grew by ${kpi.execDeltaPct}%`,
      subtitle: 'Compared to the previous period (Demo)',
      icon: TrendingUp,
    },
    {
      title: `+${kpi.newUsersK}K new users`,
      subtitle: `Total active users at ${kpi.activeUsersK}K (Demo)`,
      icon: Users,
    },
    {
      title: `${kpi.successRatePct}% success rate`,
      subtitle: `Response time improved by ${kpi.responseImprovedPct}% (Demo)`,
      icon: Zap,
    },
  ]

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex items-center gap-2 pb-3">
          <Sparkles className="h-4 w-4 text-forge" />
          <h2 className="font-display text-base font-bold text-ink">
            Key Insights
          </h2>
        </div>

        <div className="space-y-3">
          {insights.map((ins) => {
            const Icon = ins.icon
            return (
              <div
                key={ins.title}
                className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-forge">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-xs font-bold text-ink">
                    {ins.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {ins.subtitle}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-400">
        Computed from local demonstration metrics.
      </p>
    </div>
  )
}
