import { Activity, X } from 'lucide-react'
import type { ExecutionRecord } from '@/features/monitoring/types/monitoringTypes'

interface ExecutionDetailsDrawerProps {
  execution: ExecutionRecord | null
  onClose: () => void
}

export function ExecutionDetailsDrawer({
  execution,
  onClose,
}: ExecutionDetailsDrawerProps) {
  if (!execution) return null

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Execution ${execution.id}`}
    >
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-forge">
              <Activity className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-lg font-bold text-ink">
                {execution.id}
              </h3>
              <p className="text-xs text-slate-500">
                {execution.agent} · {execution.workflow}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close execution details"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs">
          {[
            ['Model', execution.model],
            ['Status', execution.status],
            ['Started At', execution.startedAt],
            ['Completed At', execution.completedAt ?? 'In progress (Demo)'],
            ['Duration', execution.duration],
            ['Tokens Used', execution.tokensUsed.toLocaleString()],
            ['Estimated Cost (Demo)', `${execution.costAda.toFixed(4)} ADA`],
          ].map(([k, v]) => (
            <div
              key={k}
              className="flex justify-between rounded-xl bg-slate-50 px-3 py-2"
            >
              <span className="text-slate-500">{k}</span>
              <span className="font-semibold text-ink">{v}</span>
            </div>
          ))}

          <div>
            <p className="mb-1 font-semibold text-ink">Input Summary</p>
            <p className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 text-slate-600">
              {execution.inputSummary}
            </p>
          </div>

          <div>
            <p className="mb-1 font-semibold text-ink">Output Summary</p>
            <p className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 text-slate-600">
              {execution.outputSummary}
            </p>
          </div>

          <div>
            <p className="mb-1 font-semibold text-ink">
              Tool Calls & Stages
            </p>
            <div className="flex flex-wrap gap-1.5">
              {execution.toolCalls.map((t) => (
                <span
                  key={t}
                  className="rounded-lg bg-emerald-50 px-2 py-0.5 font-mono text-xs font-semibold text-forge"
                >
                  {t}
                </span>
              ))}
              {execution.stages.map((s) => (
                <span
                  key={s}
                  className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
