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
import { EARNINGS_VS_PAYOUTS_SERIES } from '@/features/wallet/data/mockWalletData'
import type { WalletDateRange } from '@/features/wallet/types/walletTypes'
import { cn } from '@/lib/utils'

const DATE_FILTERS: { id: WalletDateRange; label: string }[] = [
  { id: '7D', label: '7D' },
  { id: '30D', label: '30D' },
  { id: '90D', label: '90D' },
  { id: '1Y', label: '1Y' },
]

export function EarningsPayoutChart() {
  const [range, setRange] = useState<WalletDateRange>('30D')
  const data = EARNINGS_VS_PAYOUTS_SERIES[range]

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold text-ink">
            Earnings vs Payouts
          </h2>
          <div className="mt-1 flex items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
              <span className="h-2 w-2 rounded-full bg-forge" />
              Earnings (ADA)
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
              <span className="h-2 w-2 rounded-full bg-forge-bright" />
              Payouts (ADA)
            </span>
          </div>
        </div>

        <div
          className="inline-flex rounded-xl border border-slate-200/90 bg-slate-50 p-0.5"
          role="group"
          aria-label="Earnings vs Payouts date range"
        >
          {DATE_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setRange(f.id)}
              aria-pressed={range === f.id}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer',
                range === f.id
                  ? 'bg-forge text-on-primary shadow-2xs'
                  : 'text-slate-600 hover:text-ink'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 10, right: 10, left: -16, bottom: 0 }}
          >
            <defs>
              <linearGradient id="walletEarnGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.25} />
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
                borderRadius: '10px',
                border: '1px solid var(--border)',
                fontSize: '11px',
              }}
              formatter={(value: unknown, name: unknown) => [
                `${value} ADA (Demo)`,
                name === 'earningsAda' ? 'Earnings' : 'Payouts',
              ]}
            />
            <Area
              type="monotone"
              dataKey="earningsAda"
              stroke="var(--chart-1)"
              strokeWidth={2.5}
              fill="url(#walletEarnGrad)"
              dot={{ r: 3, fill: 'var(--chart-1)' }}
            />
            <Area
              type="monotone"
              dataKey="payoutsAda"
              stroke="var(--chart-3)"
              strokeWidth={2.2}
              fill="transparent"
              dot={{ r: 3, fill: 'var(--chart-3)' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
