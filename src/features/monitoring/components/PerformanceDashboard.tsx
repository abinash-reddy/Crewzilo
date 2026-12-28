import { Download } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const AGENT_PERF = [
  { agent: 'CodeGen Pro', p50: 1.4, p95: 2.8, throughput: 420, success: 99.4 },
  { agent: 'ResearchAI', p50: 2.1, p95: 3.9, throughput: 310, success: 99.1 },
  { agent: 'MarketSense', p50: 2.6, p95: 4.8, throughput: 240, success: 98.2 },
  { agent: 'SupportBot', p50: 1.8, p95: 3.2, throughput: 290, success: 98.9 },
  { agent: 'DataAnalystAI', p50: 1.6, p95: 3.0, throughput: 210, success: 99.2 },
]

export function PerformanceDashboard({
  onFeedback,
}: {
  onFeedback?: (msg: string) => void
}) {
  const handleExport = () => {
    const header = 'Agent,P50 (s),P95 (s),Throughput (req/hr),Success (%)\n'
    const body = AGENT_PERF.map(
      (r) => `"${r.agent}","${r.p50}","${r.p95}","${r.throughput}","${r.success}"`
    ).join('\n')
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'agentforge-performance-report-demo.csv'
    a.click()
    URL.revokeObjectURL(url)
    onFeedback?.('Exported performance report CSV (Demo).')
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ['Avg Latency', '2.4s'],
          ['P50 Latency', '1.8s'],
          ['P95 Latency', '3.6s'],
          ['P99 Latency', '4.9s'],
          ['Throughput', '186 req/s'],
          ['Success Rate', '99.1%'],
        ].map(([label, val]) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card"
          >
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p className="mt-1 font-display text-base font-bold text-ink">
              {val}
            </p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-ink">
              Agent Latency Comparison (Demo)
            </h2>
            <p className="text-xs text-slate-500">
              P50 vs P95 response time in seconds.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-ink hover:text-forge cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export Report
          </button>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={AGENT_PERF}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--bg)"
              />
              <XAxis
                dataKey="agent"
                tick={{ fontSize: 11, fill: 'var(--ink-2)' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 10, fill: '#7A819E' }}
                axisLine={false}
                tickLine={false}
                width={28}
              />
              <Tooltip
                contentStyle={{ fontSize: '11px', borderRadius: '10px' }}
              />
              <Bar dataKey="p50" name="P50 (s)" fill="var(--chart-3)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="p95" name="P95 (s)" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  )
}
