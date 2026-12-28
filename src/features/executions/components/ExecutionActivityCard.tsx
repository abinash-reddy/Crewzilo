import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity } from 'lucide-react'
import { describeExecutionError, executionsApi, formatDuration, type ExecutionSummary } from '@/features/executions/api/executionsApi'

/**
 * Real execution activity (counts and average duration) from the execution
 * runtime. Used on pages whose other figures are still illustrative, so the
 * note makes clear which numbers are real. No revenue, success-rate
 * projections or token costs are shown: they are not measured.
 */
export function ExecutionActivityCard({ note }: { note: string }) {
  const [summary, setSummary] = useState<ExecutionSummary | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    executionsApi
      .summary()
      .then((s) => alive && setSummary(s))
      .catch((err) => alive && setError(describeExecutionError(err, 'Execution data unavailable')))
    return () => {
      alive = false
    }
  }, [])

  const finished = summary
    ? (summary.byStatus.completed ?? 0) + (summary.byStatus.failed ?? 0) + (summary.byStatus.timed_out ?? 0) + (summary.byStatus.cancelled ?? 0)
    : 0

  return (
    <section className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
          <Activity className="h-4 w-4 text-forge-bright" /> Execution activity
          <span className="rounded-full border border-emerald-200 bg-white px-2 py-0.5 text-xs font-bold text-forge-bright">LIVE DATA</span>
        </h2>
        <Link to="/app/runs" className="text-xs font-semibold text-forge">
          Open monitoring →
        </Link>
      </div>
      {error ? (
        <p className="text-xs text-slate-600">{error}</p>
      ) : !summary ? (
        <div className="h-12 animate-pulse rounded-xl bg-white/70" />
      ) : summary.total === 0 ? (
        <p className="text-xs text-slate-600">No executions recorded yet.</p>
      ) : (
        <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
          {[
            ['Total runs', summary.total],
            ['Completed', summary.byStatus.completed ?? 0],
            ['Failed', summary.byStatus.failed ?? 0],
            ['Timed out', summary.byStatus.timed_out ?? 0],
            ['Avg. duration', formatDuration(summary.averageDurationMs)],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-lg border border-emerald-100 bg-white px-3 py-2">
              <dt className="text-xs text-slate-500">{label}</dt>
              <dd className="font-semibold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-2 text-xs text-slate-500">
        {note}
        {summary && finished > 0 && ` Based on ${finished} finished run${finished === 1 ? '' : 's'} you can see.`}
      </p>
    </section>
  )
}
