import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AGENT_INSIGHTS_TREND } from '@/features/agents/data/mockAgents'

export function AgentPerformanceChart({ scale = 1 }: { scale?: number }) {
  const data = AGENT_INSIGHTS_TREND.map((p) => ({
    date: p.date,
    executions: Math.round(p.executions * scale),
  }))

  return (
    <div className="h-40 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 8, right: 6, left: -24, bottom: 0 }}
        >
          <defs>
            <linearGradient id="agentInsightGrad" x1="0" y1="0" x2="0" y2="1">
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
            dataKey="date"
            tick={{ fontSize: 10, fill: 'var(--ink-2)' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 10, fill: 'var(--ink-2)' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: number) =>
              v >= 1000 ? `${(v / 1000).toFixed(0)}K` : `${v}`
            }
          />
          <Tooltip
            contentStyle={{
              borderRadius: '10px',
              border: '1px solid var(--border)',
              fontSize: '11px',
            }}
            formatter={(val: unknown) => [
              `${Number(val).toLocaleString()} (Demo)`,
              'Executions',
            ]}
          />
          <Area
            type="monotone"
            dataKey="executions"
            stroke="var(--chart-1)"
            strokeWidth={2.2}
            fill="url(#agentInsightGrad)"
            dot={{ r: 2.5, fill: 'var(--chart-1)' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
