import { Clock } from 'lucide-react'
import { type AgentDetailData } from '@/data/mockAgentDetails'

export function AgentUpdates({ data }: { data: AgentDetailData }) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold text-ink">
          Release Updates
        </h2>
        <span className="text-xs text-slate-500">Demo changelog</span>
      </div>

      <div className="space-y-4">
        {data.updates.map((upd) => (
          <div
            key={upd.version}
            className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-mono text-xs font-semibold text-forge">
                  {upd.version}
                </span>
                <h3 className="font-display text-base font-semibold text-ink">
                  {upd.title}
                </h3>
              </div>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5" />
                {upd.date}
              </span>
            </div>

            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-600">
              {upd.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
