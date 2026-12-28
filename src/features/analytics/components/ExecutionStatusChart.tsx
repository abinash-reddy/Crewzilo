import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { KPI_BY_RANGE } from '@/features/analytics/data/mockAnalyticsData'
import type { AnalyticsDateRange } from '@/features/analytics/types/analyticsTypes'
import { calculateStatusPercentages } from '@/features/analytics/utils/analyticsUtils'

export function ExecutionStatusChart({
  dateRange,
}: {
  dateRange: AnalyticsDateRange
}) {
  const kpi = KPI_BY_RANGE[dateRange]
  const stats = calculateStatusPercentages(
    kpi.successfulK,
    kpi.failedK,
    kpi.pendingK
  )

  const chartData = [
    {
      name: 'Successful',
      value: kpi.successfulK,
      pct: stats.successPct,
      color: 'var(--chart-3)',
    },
    {
      name: 'Failed',
      value: kpi.failedK,
      pct: stats.failedPct,
      color: '#F43F5E',
    },
    {
      name: 'Pending',
      value: kpi.pendingK,
      pct: stats.pendingPct,
      color: '#F59E0B',
    },
  ]

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-ink">
          Execution Status
        </h2>
        <span className="text-xs font-medium text-slate-400">
          Total: {stats.totalK}K
        </span>
      </div>

      <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row">
        <div className="relative h-36 w-36 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={42}
                outerRadius={60}
                paddingAngle={3}
                stroke="none"
              >
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  fontSize: '11px',
                }}
                formatter={(value: unknown) => [`${value}K (Demo)`, 'Runs']}
              />
            </PieChart>
          </ResponsiveContainer>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-display text-base font-bold text-ink">
              {stats.successPct}%
            </span>
            <span className="text-xs font-medium text-slate-500">
              Success
            </span>
          </div>
        </div>

        <ul className="w-full space-y-2.5 text-xs">
          {chartData.map((item) => (
            <li
              key={item.name}
              className="flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2 text-slate-700">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                {item.name}
              </span>
              <span className="font-semibold text-ink">
                {item.value}K{' '}
                <span className="font-normal text-slate-400">
                  ({item.pct}%)
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
