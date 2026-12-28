import { Cpu } from 'lucide-react'
import { Area, AreaChart, ResponsiveContainer, Tooltip } from 'recharts'
import { RESOURCE_MINI_TREND } from '@/features/monitoring/data/mockMonitoringData'

function MiniGauge({
  label,
  value,
  pct,
  color,
}: {
  label: string
  value: string
  pct: number
  color: string
}) {
  const r = 24
  const c = 2 * Math.PI * r
  const offset = c - (pct / 100) * c

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex h-16 w-16 items-center justify-center">
        <svg className="h-16 w-16 -rotate-90" viewBox="0 0 60 60">
          <circle
            cx="30"
            cy="30"
            r={r}
            stroke="var(--border)"
            strokeWidth="6"
            fill="none"
          />
          <circle
            cx="30"
            cy="30"
            r={r}
            stroke={color}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            fill="none"
          />
        </svg>
        <span className="absolute font-display text-xs font-bold text-ink">
          {value}
        </span>
      </div>
      <span className="mt-1 text-xs font-medium text-slate-500">
        {label}
      </span>
    </div>
  )
}

export function ResourceUsagePanel() {
  return (
    <section
      aria-label="System Resource Usage"
      className="flex flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
    >
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
              <Cpu className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-ink">
              System Resource Usage
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-400">
            Simulated
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 py-2">
          <MiniGauge label="CPU" value="42%" pct={42} color="var(--chart-1)" />
          <MiniGauge label="Memory" value="68%" pct={68} color="var(--chart-3)" />
          <MiniGauge label="Requests/s" value="186" pct={74} color="#1F93B0" />
        </div>
      </div>

      <div className="mt-2 h-14 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={RESOURCE_MINI_TREND}>
            <Tooltip
              contentStyle={{ fontSize: '10px', borderRadius: '8px' }}
            />
            <Area
              type="monotone"
              dataKey="rps"
              stroke="var(--chart-1)"
              strokeWidth={2}
              fill="var(--chart-1)"
              fillOpacity={0.12}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}
