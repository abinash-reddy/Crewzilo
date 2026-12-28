import { Download } from 'lucide-react'

const USAGE_ROWS = [
  {
    agent: 'CodeGen Pro',
    model: 'Gemini 2.5 Flash',
    executions: '15.4K',
    tokens: '14.2M',
    costAda: '18.40 ADA',
    avgDuration: '1.8s',
  },
  {
    agent: 'ResearchAI',
    model: 'Gemini 2.5 Flash',
    executions: '10.6K',
    tokens: '9.8M',
    costAda: '12.60 ADA',
    avgDuration: '2.4s',
  },
  {
    agent: 'MarketSense',
    model: 'Gemini 2.5',
    executions: '7.7K',
    tokens: '5.4M',
    costAda: '9.20 ADA',
    avgDuration: '3.1s',
  },
  {
    agent: 'SupportBot',
    model: 'Gemini 2.5 Flash',
    executions: '5.8K',
    tokens: '3.1M',
    costAda: '6.80 ADA',
    avgDuration: '2.1s',
  },
]

export function UsageAnalyticsDashboard({
  onFeedback,
}: {
  onFeedback?: (msg: string) => void
}) {
  const handleExport = () => {
    const header = 'Agent,Model,Executions,Tokens,Estimated Cost (Demo),Avg Duration\n'
    const body = USAGE_ROWS.map(
      (r) =>
        `"${r.agent}","${r.model}","${r.executions}","${r.tokens}","${r.costAda}","${r.avgDuration}"`
    ).join('\n')
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'agentforge-usage-analytics-demo.csv'
    a.click()
    URL.revokeObjectURL(url)
    onFeedback?.('Exported usage analytics CSV (Demo).')
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ['Total Executions', '48.2K'],
          ['Total Tokens', '32.5M'],
          ['Input Tokens', '11.4M'],
          ['Output Tokens', '21.1M'],
          ['Est. Cost (Demo)', '47.00 ADA'],
          ['Avg Cost / Run', '0.00097 ADA'],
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
              Token & Cost Breakdown (Demo Estimates)
            </h2>
            <p className="text-xs text-slate-500">
              Illustrative model token usage — not real billing charges.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-ink hover:text-forge cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
                <th className="py-2 pr-3">Agent</th>
                <th className="py-2 pr-3">Model</th>
                <th className="py-2 pr-3">Executions</th>
                <th className="py-2 pr-3">Tokens</th>
                <th className="py-2 pr-3">Est. Cost</th>
                <th className="py-2 text-right">Avg Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {USAGE_ROWS.map((r) => (
                <tr key={r.agent} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-3 font-semibold text-ink">
                    {r.agent}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600">{r.model}</td>
                  <td className="py-2.5 pr-3 text-slate-600">{r.executions}</td>
                  <td className="py-2.5 pr-3 text-slate-600">{r.tokens}</td>
                  <td className="py-2.5 pr-3 font-display font-bold text-forge">
                    {r.costAda}
                  </td>
                  <td className="py-2.5 text-right text-slate-600">
                    {r.avgDuration}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
