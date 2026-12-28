import { useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { EXECUTION_TRENDS_BY_RANGE } from '@/features/analytics/data/mockAnalyticsData'
import type {
  AnalyticsDateRange,
  TrendMetricTab,
} from '@/features/analytics/types/analyticsTypes'
import { cn } from '@/lib/utils'

const TABS: { id: TrendMetricTab; label: string }[] = [
  { id: 'executions', label: 'Executions' },
  { id: 'users', label: 'Users' },
  { id: 'cost', label: 'Cost' },
]

export function ExecutionTrendsChart({
  dateRange,
}: {
  dateRange: AnalyticsDateRange
}) {
  const [tab, setTab] = useState<TrendMetricTab>('executions')
  const points = EXECUTION_TRENDS_BY_RANGE[dateRange]

  const formatY = (val: number) => {
    if (tab === 'cost') return `${val}`
    return val >= 1000 ? `${(val / 1000).toFixed(0)}K` : `${val}`
  }

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold text-ink">
            Execution Trends
          </h2>
          <p className="text-xs text-slate-500">
            Illustrative demonstration telemetry
          </p>
        </div>

        <div
          className="inline-flex rounded-xl border border-slate-200/90 bg-slate-50 p-0.5"
          role="tablist"
          aria-label="Execution trend metric"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'rounded-lg px-3 py-1 text-xs font-semibold transition-all cursor-pointer',
                tab === t.id
                  ? 'bg-forge text-on-primary shadow-2xs'
                  : 'text-slate-600 hover:text-ink'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={points}
            margin={{ top: 10, right: 10, left: -16, bottom: 0 }}
          >
            <defs>
              <linearGradient id="execTrendGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.28} />
                <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="var(--border)"
            />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 11, fill: 'var(--ink-2)' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: 'var(--ink-2)' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={formatY}
            />
            <Tooltip
              contentStyle={{
                borderRadius: '12px',
                border: '1px solid var(--border)',
                fontSize: '12px',
              }}
              formatter={(value: unknown) => [
                tab === 'cost'
                  ? `${value} ADA (Demo)`
                  : `${Number(value).toLocaleString()} (Demo)`,
                tab === 'executions'
                  ? 'Executions'
                  : tab === 'users'
                    ? 'Users'
                    : 'Cost',
              ]}
            />
            <Area
              type="monotone"
              dataKey={tab}
              stroke="var(--chart-1)"
              strokeWidth={2.5}
              fill="url(#execTrendGrad)"
              dot={{ r: 3, fill: '#ffffff', stroke: 'var(--chart-1)', strokeWidth: 2 }}
              activeDot={{ r: 5, fill: 'var(--chart-1)', stroke: '#ffffff', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
