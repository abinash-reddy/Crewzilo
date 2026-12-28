import { Download, FileText } from 'lucide-react'

const REPORTS = [
  {
    id: 'rep-growth',
    title: 'User Growth Report',
    description: 'Signups, active users, and account type breakdown.',
    range: 'Mar 1 – Mar 29, 2026',
    summary: '4,892 total demo users (+18%)',
  },
  {
    id: 'rep-revenue',
    title: 'Customer Revenue Report',
    description: 'ADA spending by customer and subscription tier.',
    range: 'Mar 1 – Mar 29, 2026',
    summary: '468.00 ADA total demo revenue',
  },
  {
    id: 'rep-subs',
    title: 'Subscription Report',
    description: 'Active, trial, and cancelled subscription summaries.',
    range: 'Mar 1 – Mar 29, 2026',
    summary: '312 active customers · 1.50 ADA ARPU',
  },
  {
    id: 'rep-retention',
    title: 'Customer Retention Report',
    description: 'Cohort retention and churn rate indicators.',
    range: 'Q1 2026',
    summary: '97.2% demo retention rate',
  },
  {
    id: 'rep-usage',
    title: 'Agent Usage by Customer',
    description: 'Execution counts per customer account.',
    range: 'Mar 1 – Mar 29, 2026',
    summary: '48.2K total executions',
  },
  {
    id: 'rep-engagement',
    title: 'User Engagement Report',
    description: 'DAU/WAU/MAU and feature interaction trends.',
    range: 'Last 30 Days',
    summary: '920 DAU · 8m 42s avg session',
  },
]

export function UserReportsPanel({
  onFeedback,
}: {
  onFeedback?: (msg: string) => void
}) {
  const handleDownload = (title: string, summary: string, range: string) => {
    const csv = `Report,Period,Summary (Demo)\n"${title}","${range}","${summary}"\n`
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${title.toLowerCase().replace(/\s+/g, '-')}-demo.csv`
    a.click()
    URL.revokeObjectURL(url)
    onFeedback?.(`Downloaded demo report "${title}".`)
  }

  return (
    <section
      aria-label="User and Customer Reports"
      className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
    >
      {REPORTS.map((rep) => (
        <div
          key={rep.id}
          className="flex flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
        >
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-forge">
                <FileText className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-sm font-bold text-ink">
                  {rep.title}
                </h3>
                <p className="text-xs text-slate-400">{rep.range}</p>
              </div>
            </div>
            <p className="mt-2.5 text-xs text-slate-600">{rep.description}</p>
            <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-ink">
              {rep.summary}
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleDownload(rep.title, rep.summary, rep.range)}
            className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200/80 bg-emerald-50/40 text-xs font-semibold text-forge hover:bg-emerald-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download CSV
          </button>
        </div>
      ))}
    </section>
  )
}
