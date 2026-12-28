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
import {
  DAILY_USER_ACTIVITY,
  FEATURE_ENGAGEMENT_ROWS,
} from '@/features/users/data/mockUserManagementData'

export function UserEngagementPanel({
  onFeedback,
}: {
  onFeedback?: (msg: string) => void
}) {
  const handleExport = () => {
    const header = 'Feature,Unique Users,Total Interactions,Usage %,Trend\n'
    const body = FEATURE_ENGAGEMENT_ROWS.map(
      (r) =>
        `"${r.feature}","${r.uniqueUsers}","${r.interactions}","${r.pct}%","${r.trend}"`
    ).join('\n')
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'agentforge-engagement-demo.csv'
    a.click()
    URL.revokeObjectURL(url)
    onFeedback?.('Exported engagement CSV (Demo).')
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ['DAU', '920'],
          ['WAU', '2,410'],
          ['MAU', '4,892'],
          ['Returning Users', '852'],
          ['Avg Session', '8m 42s'],
          ['Retention', '97.2%'],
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

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <section className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card xl:col-span-6">
          <h2 className="mb-3 font-display text-base font-bold text-ink">
            New vs Returning Users (7 Days · Demo)
          </h2>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={DAILY_USER_ACTIVITY}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--bg)"
                />
                <XAxis
                  dataKey="day"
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
                <Bar dataKey="returning" name="Returning" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="newUsers" name="New Users" fill="var(--chart-3)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card xl:col-span-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-ink">
              Feature Engagement (Demo)
            </h2>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-200 px-2.5 text-xs font-semibold text-ink hover:text-forge cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
                  <th className="py-2 pr-2">Feature</th>
                  <th className="py-2 pr-2">Unique</th>
                  <th className="py-2 pr-2">Interactions</th>
                  <th className="py-2 text-right">Trend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {FEATURE_ENGAGEMENT_ROWS.map((r) => (
                  <tr key={r.feature}>
                    <td className="py-2.5 pr-2 font-semibold text-ink">
                      {r.feature}
                    </td>
                    <td className="py-2.5 pr-2 text-slate-600">
                      {r.uniqueUsers.toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-2 text-slate-600">
                      {r.interactions.toLocaleString()} ({r.pct}%)
                    </td>
                    <td className="py-2.5 text-right font-semibold text-forge-bright">
                      {r.trend}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  )
}
