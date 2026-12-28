import { Clock, Cpu, Hash, Zap } from 'lucide-react'
import { usePlaygroundStore } from '@/features/playground/store/usePlaygroundStore'
import { cn } from '@/lib/utils'

export function ExecutionDetails() {
  const metrics = usePlaygroundStore((s) => s.executionMetrics)

  return (
    <div className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card">
      <div className="flex items-center justify-between gap-2 pb-3">
        <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink">
          <Zap className="h-4 w-4 text-forge" />
          Execution Details
        </span>

        <span
          className={cn(
            'rounded-full px-2.5 py-0.5 text-xs font-semibold',
            metrics.status === 'Completed'
              ? 'bg-emerald-50 text-forge-bright'
              : metrics.status === 'Running'
                ? 'bg-emerald-50 text-forge'
                : 'bg-slate-100 text-slate-500'
          )}
        >
          {metrics.status}
        </span>
      </div>

      <dl className="space-y-2.5 border-t border-slate-100 pt-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <dt className="inline-flex items-center gap-1.5 text-slate-500">
            <Clock className="h-3.5 w-3.5" />
            Execution Time
          </dt>
          <dd className="font-semibold text-ink">
            {metrics.executionTime}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="inline-flex items-center gap-1.5 text-slate-500">
            <Cpu className="h-3.5 w-3.5" />
            Model Used
          </dt>
          <dd className="font-semibold text-ink">{metrics.modelUsed}</dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="inline-flex items-center gap-1.5 text-slate-500">
            <Hash className="h-3.5 w-3.5" />
            Tokens (In / Out)
          </dt>
          <dd className="font-semibold text-ink">
            {metrics.inputTokens.toLocaleString()} /{' '}
            {metrics.outputTokens.toLocaleString()}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="inline-flex items-center gap-1.5 text-slate-500">
            <Zap className="h-3.5 w-3.5 text-forge" />
            Est. Cost (C402)
          </dt>
          <dd className="font-semibold text-forge">
            {metrics.estimatedCostAda}
          </dd>
        </div>
      </dl>

      <p className="mt-3 border-t border-slate-100 pt-2.5 text-xs leading-relaxed text-slate-400">
        Illustrative demo metrics only. No live LLM billing or Cardano
        transaction occurs.
      </p>
    </div>
  )
}
