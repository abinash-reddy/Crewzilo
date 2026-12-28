import { useState, type FormEvent } from 'react'
import { Columns2, Play, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PLAYGROUND_AGENT_PRESETS } from '@/features/playground/data/playgroundMockData'

interface AgentComparisonProps {
  open: boolean
  onClose: () => void
}

export function AgentComparison({ open, onClose }: AgentComparisonProps) {
  const [leftId, setLeftId] = useState(PLAYGROUND_AGENT_PRESETS[0].agent.id)
  const [rightId, setRightId] = useState(PLAYGROUND_AGENT_PRESETS[1].agent.id)
  const [prompt, setPrompt] = useState(
    'Analyze a React dashboard architecture and suggest performance improvements.'
  )
  const [submittedPrompt, setSubmittedPrompt] = useState<string | null>(null)

  if (!open) return null

  const leftPreset =
    PLAYGROUND_AGENT_PRESETS.find((p) => p.agent.id === leftId) ??
    PLAYGROUND_AGENT_PRESETS[0]
  const rightPreset =
    PLAYGROUND_AGENT_PRESETS.find((p) => p.agent.id === rightId) ??
    PLAYGROUND_AGENT_PRESETS[1]

  const handleRunCompare = (e: FormEvent) => {
    e.preventDefault()
    if (!prompt.trim()) return
    setSubmittedPrompt(prompt.trim())
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Compare AI Agents"
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Columns2 className="h-4 w-4 text-forge" />
            <h3 className="font-display text-base font-bold text-ink">
              Compare Agents (Simulated Demo)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleRunCompare} className="mt-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-500">
                Agent A
              </label>
              <select
                value={leftId}
                onChange={(e) => setLeftId(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold text-ink"
              >
                {PLAYGROUND_AGENT_PRESETS.map((p) => (
                  <option key={p.agent.id} value={p.agent.id}>
                    {p.agent.name} ({p.agent.category})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500">
                Agent B
              </label>
              <select
                value={rightId}
                onChange={(e) => setRightId(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold text-ink"
              >
                {PLAYGROUND_AGENT_PRESETS.map((p) => (
                  <option key={p.agent.id} value={p.agent.id}>
                    {p.agent.name} ({p.agent.category})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Enter shared prompt..."
              className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-forge"
            />
            <Button type="submit" size="sm" className="h-9 text-xs">
              <Play className="h-3.5 w-3.5" />
              Run Comparison
            </Button>
          </div>
        </form>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[leftPreset, rightPreset].map((preset) => (
            <div
              key={preset.agent.id}
              className="rounded-2xl border border-slate-200/85 bg-slate-50/60 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-sm font-bold text-ink">
                  {preset.agent.name}
                </h4>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-forge">
                  {preset.agent.category}
                </span>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {submittedPrompt
                  ? `[Simulated response to "${submittedPrompt.slice(0, 60)}..."]: ${preset.sampleComparisonSummary}`
                  : preset.sampleComparisonSummary}
              </p>

              <div className="mt-4 flex items-center justify-between border-t border-slate-200/70 pt-2.5 text-xs text-slate-500">
                <span>
                  Time: <strong>{preset.sampleComparisonLatency}</strong>
                </span>
                <span>
                  Tokens: <strong>{preset.sampleComparisonTokens}</strong>
                </span>
              </div>
            </div>
          ))}
        </div>

        <p className="mt-4 text-center text-xs text-slate-400">
          Comparison outputs, response times, and token estimates are simulated
          for demonstration purposes.
        </p>
      </div>
    </div>
  )
}
