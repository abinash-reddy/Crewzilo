import { BarChart3, Cpu, FileText, Layers } from 'lucide-react'
import { MODEL_USAGE_BREAKDOWN } from '@/features/analytics/data/mockAnalyticsData'

interface ModelTokenUsageProps {
  selectedModel: string
  onSelectModel: (model: string) => void
}

export function ModelTokenUsage({
  selectedModel,
  onSelectModel,
}: ModelTokenUsageProps) {
  const activeSummary =
    MODEL_USAGE_BREAKDOWN.find((m) => m.model === selectedModel) ??
    MODEL_USAGE_BREAKDOWN[0]

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex items-center justify-between gap-2 pb-3">
          <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink">
            <Layers className="h-4 w-4 text-forge" />
            Model &amp; Token Usage
          </span>

          <select
            value={selectedModel}
            onChange={(e) => onSelectModel(e.target.value)}
            aria-label="Filter model usage"
            className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 outline-none focus:border-forge cursor-pointer"
          >
            <option value="All">All Models (Gemini 2.5 Flash)</option>
            {MODEL_USAGE_BREAKDOWN.map((m) => (
              <option key={m.model} value={m.model}>
                {m.model}
              </option>
            ))}
          </select>
        </div>

        <dl className="space-y-2.5 border-t border-slate-100 pt-3 text-xs">
          <div className="flex items-center justify-between">
            <dt className="inline-flex items-center gap-1.5 text-slate-500">
              <Cpu className="h-3.5 w-3.5 text-forge" />
              Model Used
            </dt>
            <dd className="font-semibold text-ink">
              {activeSummary.model} (demo)
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="inline-flex items-center gap-1.5 text-slate-500">
              <FileText className="h-3.5 w-3.5 text-forge" />
              Total Input Tokens
            </dt>
            <dd className="font-bold text-ink">
              {activeSummary.inputTokensM.toFixed(1)}M
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="inline-flex items-center gap-1.5 text-slate-500">
              <FileText className="h-3.5 w-3.5 text-forge-bright" />
              Total Output Tokens
            </dt>
            <dd className="font-bold text-ink">
              {activeSummary.outputTokensM.toFixed(1)}M
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="inline-flex items-center gap-1.5 text-slate-500">
              <Layers className="h-3.5 w-3.5 text-forge" />
              Total Tokens
            </dt>
            <dd className="font-bold text-forge">
              {activeSummary.totalTokensM.toFixed(1)}M
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="inline-flex items-center gap-1.5 text-slate-500">
              <BarChart3 className="h-3.5 w-3.5 text-slate-400" />
              Avg. Tokens / Execution
            </dt>
            <dd className="font-semibold text-ink">
              {activeSummary.avgTokensPerRun}
            </dd>
          </div>
        </dl>
      </div>

      {/* Model Distribution Mini Bar */}
      <div className="mt-4 border-t border-slate-100 pt-3">
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
          {MODEL_USAGE_BREAKDOWN.map((m, i) => (
            <div
              key={m.model}
              style={{
                width: `${m.sharePct}%`,
                backgroundColor:
                  i === 0
                    ? 'var(--primary)'
                    : i === 1
                      ? 'var(--primary-bright)'
                      : i === 2
                        ? '#13A06F'
                        : '#A9B8FF',
              }}
              title={`${m.model}: ${m.sharePct}%`}
            />
          ))}
        </div>
        <p className="mt-1.5 text-xs text-slate-400">
          Model token distribution across demo runs.
        </p>
      </div>
    </div>
  )
}
