import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart3 } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Button } from '@/components/ui/button'
import { API_USAGE_SERIES } from '@/features/integrations/data/mockAPIData'
import { cn } from '@/lib/utils'

export function APIUsageDashboard() {
  const [range, setRange] = useState<'7D' | '30D' | '90D'>('30D')
  const points = API_USAGE_SERIES[range]

  return (
    <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-forge" />
          <h2 className="font-display text-sm font-bold text-ink">
            API Usage &amp; Limits{' '}
            <span className="font-normal text-slate-400">
              (Illustrative Demo)
            </span>
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-ink">
            1.24M / 2.00M Calls{' '}
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-forge">
              62%
            </span>
          </span>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            {(['7D', '30D', '90D'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer',
                  range === r
                    ? 'bg-forge text-on-primary'
                    : 'text-slate-600 hover:text-ink'
                )}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-gradient-to-r from-forge to-forge-bright"
          style={{ width: '62%' }}
        />
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap gap-4">
          <span>
            Plan: <strong className="text-ink">Pro (C402)</strong>
          </span>
          <span>
            Limit:{' '}
            <strong className="text-ink">2,000,000 calls / month</strong>
          </span>
          <span>
            Avg. Response: <strong className="text-forge-bright">420 ms</strong>
          </span>
        </div>

        <Link to="/pricing">
          <Button variant="outline" size="sm" className="h-7 px-3 text-xs">
            Manage Plan
          </Button>
        </Link>
      </div>

      <div className="mt-4 h-40 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={points}
            margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
          >
            <defs>
              <linearGradient id="apiUsageGrad" x1="0" y1="0" x2="0" y2="1">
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
              dataKey="date"
              tick={{ fontSize: 11, fill: 'var(--ink-2)' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: 'var(--ink-2)' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => `${Math.round(v / 1000)}K`}
            />
            <Tooltip
              contentStyle={{
                borderRadius: '10px',
                border: '1px solid var(--border)',
                fontSize: '11px',
              }}
              formatter={(value: unknown, name: unknown) => [
                `${Number(value).toLocaleString()} (Demo)`,
                name === 'success' ? 'Successful' : 'Failed',
              ]}
            />
            <Area
              type="monotone"
              dataKey="success"
              stroke="var(--chart-1)"
              strokeWidth={2}
              fill="url(#apiUsageGrad)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
