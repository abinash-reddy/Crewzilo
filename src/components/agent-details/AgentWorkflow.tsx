import { ArrowRight, CheckCircle2, Cpu, FileInput, Sparkles } from 'lucide-react'
import { type AgentDetailData } from '@/data/mockAgentDetails'

const STEP_ICONS = [FileInput, Sparkles, Cpu, CheckCircle2]

export function AgentWorkflow({ data }: { data: AgentDetailData }) {
  return (
    <section className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-ink">
          How It Works
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Four simple steps from prompt to production-ready output.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {data.workflowSteps.map((step, idx) => {
          const Icon = STEP_ICONS[idx] ?? Sparkles
          const isTeal = idx === 1 || idx === 3
          return (
            <div
              key={step.step}
              className="relative rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card"
            >
              <div className="flex items-center justify-between">
                <span
                  className={
                    isTeal
                      ? 'flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-forge-bright'
                      : 'flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-forge'
                  }
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="font-mono text-xs font-semibold text-slate-400">
                  0{step.step}
                </span>
              </div>
              <h3 className="mt-3 font-display text-sm font-semibold text-ink">
                {step.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {step.description}
              </p>
              {idx < data.workflowSteps.length - 1 && (
                <ArrowRight
                  aria-hidden="true"
                  className="hidden lg:block absolute -right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-400"
                />
              )}
            </div>
          )
        })}
      </div>

      {/* Static Input / Output Preview */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-forge">
            Sample Input (Demo)
          </p>
          <p className="mt-2 rounded-xl bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-700">
            {data.sampleInput}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/85 bg-slate-950 p-4 text-slate-100 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-forge-bright">
            Sample Output (Demo)
          </p>
          <pre className="mt-2 overflow-x-auto font-mono text-xs leading-relaxed text-slate-300">
            <code>{data.sampleOutput}</code>
          </pre>
        </div>
      </div>
    </section>
  )
}
