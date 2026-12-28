import { useState } from 'react'
import { Activity } from 'lucide-react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ACTIVITY_OVERVIEW_DATA } from '@/features/notifications/data/mockNotificationsData'
import { cn } from '@/lib/utils'

type RangeKey = '7D' | '30D' | '90D' | '1Y'

export function ActivityOverviewChart() {
  const [range, setRange] = useState<RangeKey>('7D')
  const data = ACTIVITY_OVERVIEW_DATA[range]

  return (
    <section
      aria-label="Activity Overview"
      className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
    >
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
            <Activity className="h-4 w-4" />
          </span>
          <h2 className="font-display text-base font-bold text-ink">
            Activity Overview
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
          <LineChart data={data}>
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
              width={30}
            />
            <Tooltip
              contentStyle={{ fontSize: '11px', borderRadius: '10px' }}
            />
            <Legend wrapperStyle={{ fontSize: '11px' }} />
            <Line
              type="monotone"
              dataKey="notifications"
              name="Notifications"
              stroke="var(--chart-1)"
              strokeWidth={2}
              dot={{ r: 2.5 }}
            />
            <Line
              type="monotone"
              dataKey="activities"
              name="Activities"
              stroke="var(--chart-3)"
              strokeWidth={2}
              dot={{ r: 2.5 }}
            />
            <Line
              type="monotone"
              dataKey="alerts"
              name="Alerts"
              stroke="#1F93B0"
              strokeWidth={2}
              dot={{ r: 2.5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}
