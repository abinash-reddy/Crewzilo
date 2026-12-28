import { useState } from 'react'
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
import { USER_GROWTH_DATA } from '@/features/users/data/mockUserManagementData'
import { cn } from '@/lib/utils'

type RangeKey = '7D' | '30D' | '90D' | '1Y'

export function UserGrowthChart() {
  const [range, setRange] = useState<RangeKey>('30D')
  const data = USER_GROWTH_DATA[range]

  return (
    <section
      aria-label="User Growth"
      className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
    >
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
            <BarChart3 className="h-4 w-4" />
          </span>
          <h2 className="font-display text-base font-bold text-ink">
            User Growth
          </h2>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 text-xs">
          {(
            [
              ['7D', '7 Days'],
              ['30D', '30 Days'],
              ['90D', '90 Days'],
              ['1Y', '1 Year'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setRange(id)}
              className={cn(
                'rounded-lg px-2.5 py-0.5 font-semibold cursor-pointer',
                range === id
                  ? 'bg-forge text-on-primary shadow-2xs'
                  : 'text-slate-600 hover:text-ink'
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <defs>
              <linearGradient id="userGrowthGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.3} />
                <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="var(--bg)"
            />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10, fill: '#7A819E' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 10, fill: '#7A819E' }}
              axisLine={false}
              tickLine={false}
              width={36}
              domain={['auto', 'auto']}
            />
            <Tooltip
              formatter={(value: unknown) => [
                `${Number(value).toLocaleString()} Users`,
                'Demo',
              ]}
              contentStyle={{
                fontSize: '11px',
                borderRadius: '10px',
                borderColor: 'var(--border)',
              }}
            />
            <Area
              type="monotone"
              dataKey="users"
              stroke="var(--chart-1)"
              strokeWidth={2.5}
              fill="url(#userGrowthGrad)"
              dot={{ r: 3, fill: 'var(--chart-1)' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}
