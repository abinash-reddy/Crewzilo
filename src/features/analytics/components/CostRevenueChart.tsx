import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { COST_REVENUE_SERIES } from '@/features/analytics/data/mockAnalyticsData'
import { calculateCostRevenueTotals } from '@/features/analytics/utils/analyticsUtils'

export function CostRevenueChart() {
  const totals = calculateCostRevenueTotals(COST_REVENUE_SERIES)

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold text-ink">
            Cost &amp; Revenue Analysis
          </h2>
          <p className="text-xs text-slate-500">
            C402 User Payments vs. Simulated AI Infra Cost (Demo)
          </p>
        </div>

        <div className="flex flex-wrap gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-forge">
            <span className="h-2 w-2 rounded-full bg-forge" />
            Revenue: {totals.totalRevenueAda} ADA
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-forge-bright">
            <span className="h-2 w-2 rounded-full bg-forge-bright" />
            Infra Cost: {totals.totalInfraCostAda} ADA
          </span>
          <span className="font-bold text-ink">
            Net: {totals.netRevenueAda} ADA ({totals.marginPct}%)
          </span>
        </div>
      </div>

      <div className="mt-3 h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={COST_REVENUE_SERIES}
            margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
          >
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
            />
            <Tooltip
              contentStyle={{
                borderRadius: '10px',
                border: '1px solid var(--border)',
                fontSize: '11px',
              }}
              formatter={(value: unknown, name: unknown) => [
                `${value} ADA (Demo)`,
                name === 'revenueAda'
                  ? 'C402 Revenue'
                  : 'Simulated Infra Cost',
              ]}
            />
            <Line
              type="monotone"
              dataKey="revenueAda"
              stroke="var(--chart-1)"
              strokeWidth={2.5}
              dot={{ r: 3, fill: 'var(--chart-1)' }}
            />
            <Line
              type="monotone"
              dataKey="infraCostAda"
              stroke="var(--chart-3)"
              strokeWidth={2.2}
              dot={{ r: 3, fill: 'var(--chart-3)' }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
