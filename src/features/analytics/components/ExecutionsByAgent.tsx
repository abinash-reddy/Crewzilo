import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import {
  AGENT_PERFORMANCE_DATA,
  KPI_BY_RANGE,
} from '@/features/analytics/data/mockAnalyticsData'
import type { AnalyticsDateRange } from '@/features/analytics/types/analyticsTypes'
import { cn } from '@/lib/utils'

interface ExecutionsByAgentProps {
  dateRange: AnalyticsDateRange
  selectedAgentId: string
  onSelectAgent: (id: string) => void
}

export function ExecutionsByAgent({
  dateRange,
  selectedAgentId,
  onSelectAgent,
}: ExecutionsByAgentProps) {
  const kpi = KPI_BY_RANGE[dateRange]
  const totalDisplay =
    kpi.totalExecutionsK >= 1000
      ? `${(kpi.totalExecutionsK / 1000).toFixed(1)}M`
      : `${kpi.totalExecutionsK}K`

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-ink">
          Executions by Agent
        </h2>
        {selectedAgentId !== 'All' && (
          <button
            type="button"
            onClick={() => onSelectAgent('All')}
            className="text-xs font-semibold text-forge hover:underline cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row">
        <div className="relative h-40 w-40 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={AGENT_PERFORMANCE_DATA}
                dataKey="sharePct"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={44}
                outerRadius={68}
                paddingAngle={3}
                stroke="none"
                onClick={(_, index) => {
                  const item = AGENT_PERFORMANCE_DATA[index]
                  if (item) {
                    onSelectAgent(
                      selectedAgentId === item.id ? 'All' : item.id
                    )
                  }
                }}
              >
                {AGENT_PERFORMANCE_DATA.map((entry) => (
                  <Cell
                    key={entry.id}
                    fill={entry.color}
                    opacity={
                      selectedAgentId !== 'All' &&
                      selectedAgentId !== entry.id
                        ? 0.35
                        : 1
                    }
                    className="cursor-pointer outline-none"
                  />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  fontSize: '12px',
                }}
                formatter={(value: unknown) => [`${value}% (Demo)`, 'Share']}
              />
            </PieChart>
          </ResponsiveContainer>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-display text-base font-bold text-ink">
              {totalDisplay}
            </span>
            <span className="text-xs font-medium text-slate-500">
              Total
            </span>
          </div>
        </div>

        <ul className="w-full space-y-1.5 text-xs">
          {AGENT_PERFORMANCE_DATA.map((item) => {
            const active = selectedAgentId === item.id
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() =>
                    onSelectAgent(active ? 'All' : item.id)
                  }
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left transition-colors cursor-pointer',
                    active
                      ? 'bg-emerald-50 font-semibold text-forge'
                      : 'hover:bg-slate-50'
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2 text-slate-700">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate">{item.name}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-ink">
                    {item.sharePct}%
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
