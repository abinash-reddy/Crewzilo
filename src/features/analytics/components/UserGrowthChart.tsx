import { useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { USER_GROWTH_DATA } from '@/features/analytics/data/mockAnalyticsData'
import type { UserGrowthTab } from '@/features/analytics/types/analyticsTypes'
import { cn } from '@/lib/utils'

const GROWTH_TABS: UserGrowthTab[] = ['Daily', 'Weekly', 'Monthly']

export function UserGrowthChart() {
  const [tab, setTab] = useState<UserGrowthTab>('Weekly')
  const data = USER_GROWTH_DATA[tab]

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold text-ink">
            User Growth
          </h2>
          <p className="text-xs text-slate-500">
            Total &amp; new users (Demo)
          </p>
        </div>

        <div
          className="inline-flex rounded-xl border border-slate-200/90 bg-slate-50 p-0.5"
          role="tablist"
          aria-label="User growth interval"
        >
          {GROWTH_TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer',
                tab === t
                  ? 'bg-forge text-on-primary shadow-2xs'
                  : 'text-slate-600 hover:text-ink'
              )}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 6, left: -20, bottom: 0 }}
          >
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
              tickFormatter={(v: number) => `${v}K`}
            />
            <Tooltip
              contentStyle={{
                borderRadius: '10px',
                border: '1px solid var(--border)',
                fontSize: '11px',
              }}
              formatter={(value: unknown) => [`${value}K (Demo)`, 'Total Users']}
            />
            <Bar
              dataKey="totalUsersK"
              fill="#7D93FF"
              radius={[6, 6, 0, 0]}
              maxBarSize={32}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
