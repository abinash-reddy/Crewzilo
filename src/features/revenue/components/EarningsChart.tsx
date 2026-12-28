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
import { REVENUE_TREND_SERIES } from '@/features/revenue/data/revenueMockData'
import type {
  ChartGranularity,
  RevenueDateRange,
} from '@/features/revenue/types/revenueTypes'
import { cn } from '@/lib/utils'

const DATE_BUTTONS: { id: RevenueDateRange; label: string }[] = [
  { id: '7D', label: '7D' },
  { id: '30D', label: '30D' },
  { id: '90D', label: '90D' },
  { id: '1Y', label: '1Y' },
]

interface EarningsChartProps {
  dateRange: RevenueDateRange
  onDateRangeChange: (range: RevenueDateRange) => void
}

export function EarningsChart({
  dateRange,
  onDateRangeChange,
}: EarningsChartProps) {
  const [granularity, setGranularity] = useState<ChartGranularity>('Daily')
  const current = REVENUE_TREND_SERIES[dateRange]

  const chartPoints =
    granularity === 'Daily'
      ? current.points
      : granularity === 'Weekly'
        ? current.points.filter((_, i) => i % 2 === 0 || i === current.points.length - 1)
        : current.points.filter((_, i) => i % 3 === 0 || i === current.points.length - 1)

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-ink">
            Earnings Overview
          </h2>
          <div className="mt-1 flex flex-wrap items-baseline gap-2">
            <span className="font-display text-2xl font-bold text-ink">
              {current.totalAda.toFixed(2)} ADA
            </span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-forge-bright">
              ↑ {current.deltaLabel}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={granularity}
            onChange={(e) => setGranularity(e.target.value as ChartGranularity)}
            aria-label="Chart granularity"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 outline-none focus:border-forge cursor-pointer"
          >
            <option value="Daily">Daily</option>
            <option value="Weekly">Weekly</option>
            <option value="Monthly">Monthly</option>
          </select>

          <div
            className="inline-flex items-center rounded-xl border border-slate-200/90 bg-slate-50 p-0.5"
            role="group"
            aria-label="Earnings date range"
          >
            {DATE_BUTTONS.map((btn) => {
              const active = dateRange === btn.id
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => onDateRangeChange(btn.id)}
                  aria-pressed={active}
                  className={cn(
                    'rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer',
                    active
                      ? 'bg-forge text-on-primary shadow-2xs'
                      : 'text-slate-600 hover:text-ink'
                  )}
                >
                  {btn.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <div className="mt-4 h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartPoints}
            margin={{ top: 10, right: 10, left: -16, bottom: 0 }}
          >
            <defs>
              <linearGradient id="revAreaGrad" x1="0" y1="0" x2="0" y2="1">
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
              dataKey="label"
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
                borderRadius: '12px',
                border: '1px solid var(--border)',
                fontSize: '12px',
                boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
              }}
              formatter={(value: unknown) => [`${value} ADA (Demo)`, 'Earnings']}
            />
            <Area
              type="monotone"
              dataKey="ada"
              stroke="var(--chart-1)"
              strokeWidth={2.5}
              fill="url(#revAreaGrad)"
              dot={{ r: 3, fill: '#ffffff', stroke: 'var(--chart-1)', strokeWidth: 2 }}
              activeDot={{ r: 5, fill: 'var(--chart-1)', stroke: '#ffffff', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
