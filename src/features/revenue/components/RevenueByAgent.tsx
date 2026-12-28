import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { AGENT_REVENUE_RECORDS } from '@/features/revenue/data/revenueMockData'
import { cn } from '@/lib/utils'

interface RevenueByAgentProps {
  selectedAgentId: string | null
  onSelectAgent: (id: string | null) => void
}

export function RevenueByAgent({
  selectedAgentId,
  onSelectAgent,
}: RevenueByAgentProps) {
  const totalAda = AGENT_REVENUE_RECORDS.reduce(
    (sum, r) => sum + r.earningsAda,
    0
  )

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold text-ink">
            Revenue by Agent
          </h2>
          <p className="text-xs text-slate-500">
            Click an agent to filter details (Demo)
          </p>
        </div>
        {selectedAgentId && (
          <button
            type="button"
            onClick={() => onSelectAgent(null)}
            className="text-xs font-semibold text-forge hover:underline cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row">
        <div className="relative h-44 w-44 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={AGENT_REVENUE_RECORDS}
                dataKey="sharePct"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={48}
                outerRadius={72}
                paddingAngle={3}
                stroke="none"
                onClick={(_, index) => {
                  const item = AGENT_REVENUE_RECORDS[index]
                  if (item) {
                    onSelectAgent(
                      selectedAgentId === item.id ? null : item.id
                    )
                  }
                }}
              >
                {AGENT_REVENUE_RECORDS.map((entry) => (
                  <Cell
                    key={entry.id}
                    fill={entry.color}
                    opacity={
                      selectedAgentId && selectedAgentId !== entry.id ? 0.35 : 1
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
              {totalAda} ADA
            </span>
            <span className="text-xs font-medium text-slate-500">
              Total Earnings
            </span>
          </div>
        </div>

        <ul className="w-full space-y-1.5 text-xs">
          {AGENT_REVENUE_RECORDS.map((item) => {
            const active = selectedAgentId === item.id
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelectAgent(active ? null : item.id)}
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
                    <span className="truncate">
                      {item.id === 'data-analyst-ai' ? 'Others' : item.name}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold text-ink">
                    {item.sharePct}%{' '}
                    <span className="font-normal text-slate-400">
                      ({item.earningsAda} ADA)
                    </span>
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
