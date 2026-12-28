import { Box, Layers, Users, Wallet, Zap } from 'lucide-react'
import { REVENUE_TREND_SERIES } from '@/features/revenue/data/revenueMockData'
import type { RevenueDateRange } from '@/features/revenue/types/revenueTypes'
import { calculateAverageRevenuePerAgent } from '@/features/revenue/utils/revenueCalculations'

export function RevenueStats({ dateRange }: { dateRange: RevenueDateRange }) {
  const series = REVENUE_TREND_SERIES[dateRange]
  const publishedCount = 12
  const avgPerAgent = calculateAverageRevenuePerAgent(
    series.totalAda,
    publishedCount
  )

  const cards = [
    {
      id: 'total-earnings',
      label: 'Total Earnings',
      value: `${series.totalAda.toFixed(2)} ADA`,
      delta: series.deltaLabel,
      icon: Wallet,
      iconBg: 'bg-emerald-50 border-emerald-100 text-forge',
    },
    {
      id: 'total-executions',
      label: 'Total Executions',
      value: series.executionsLabel,
      delta: '+32% (Demo)',
      icon: Zap,
      iconBg: 'bg-emerald-50 border-emerald-100 text-forge',
    },
    {
      id: 'active-users',
      label: 'Active Users',
      value: series.usersLabel,
      delta: '+18% (Demo)',
      icon: Users,
      iconBg: 'bg-emerald-50 border-emerald-100 text-emerald-600',
    },
    {
      id: 'published-agents',
      label: 'Published Agents',
      value: String(publishedCount),
      delta: '+3 new (Demo)',
      icon: Box,
      iconBg: 'bg-emerald-50 border-emerald-100 text-forge',
    },
    {
      id: 'avg-revenue',
      label: 'Avg. Revenue / Agent',
      value: `${avgPerAgent} ADA`,
      delta: '+19% (Demo)',
      icon: Layers,
      iconBg: 'bg-teal-50 border-teal-100 text-forge-bright',
    },
  ]

  return (
    <section aria-label="Revenue Statistics (Illustrative Demo Data)">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.id}
              className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${card.iconBg}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-slate-500">
                    {card.label}
                  </p>
                  <p className="font-display text-lg font-bold tracking-tight text-ink">
                    {card.value}
                  </p>
                </div>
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
