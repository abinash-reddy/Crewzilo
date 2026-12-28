import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Calculator, CalendarDays, Globe, Plug, Ruler, Search, Type } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toolReadiness, type ToolReadiness } from '@/features/agent-builder/data/toolStatus'
import { useAgentBuilderStore } from '@/features/agent-builder/store/useAgentBuilderStore'
import { executionsApi } from '@/features/executions/api/executionsApi'
import type { ToolIntegrationItem } from '@/features/agent-builder/types/builderTypes'
import { cn } from '@/lib/utils'

const ICONS: Record<ToolIntegrationItem['iconName'], typeof Calculator> = {
  calculator: Calculator,
  calendar: CalendarDays,
  type: Type,
  ruler: Ruler,
  globe: Globe,
  search: Search,
  plug: Plug,
}

const READINESS: Record<ToolReadiness, { label: string; className: string } | null> = {
  ready: { label: 'Ready', className: 'bg-live-soft text-live' },
  'needs-key': { label: 'Needs a key on the server', className: 'bg-wait-soft text-wait' },
  unavailable: { label: 'Not available in runs yet', className: 'bg-wait-soft text-wait' },
  unknown: null,
}

interface ToolsIntegrationStepProps {
  onPrev: () => void
  onNext: () => void
}

export function ToolsIntegrationStep({ onPrev, onNext }: ToolsIntegrationStepProps) {
  const tools = useAgentBuilderStore((s) => s.draft.tools)
  const toggleTool = useAgentBuilderStore((s) => s.toggleTool)

  // Which tools the engine can run right now; unknown while it is offline.
  const caps = useQuery({ queryKey: ['execution-capabilities'], queryFn: () => executionsApi.capabilities(), staleTime: 60_000 })
  const enabledCount = tools.filter((t) => t.enabled).length

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-base font-bold text-ink">3. Tools</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
          A tool lets the agent do something a model cannot do reliably on its own. Switch on only what this agent needs
          ({enabledCount} on). Then tell it in its instructions when to use each one.
        </p>
        {caps.isSuccess && !caps.data.engineReachable && (
          <p className="mt-2 rounded-xl bg-wait-soft px-3 py-2 text-sm text-wait">
            The run engine is not reachable, so tool status cannot be checked right now.
          </p>
        )}
      </div>

      <ul className="max-h-[32rem] space-y-2.5 overflow-y-auto pr-1">
        {tools.map((tool) => {
          const Icon = ICONS[tool.iconName] ?? Plug
          const status = READINESS[toolReadiness(tool.id, caps.data)]
          return (
            <li
              key={tool.id}
              className={cn(
                `tone-${tool.tone} rounded-2xl border p-3 transition-colors`,
                tool.enabled ? 'tone-border bg-[var(--tone-soft)]' : 'border-line bg-white'
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  aria-hidden
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                    tool.enabled ? 'tone-solid' : 'tone-chip'
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-ink">
                    {tool.name}
                    {status && (
                      <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', status.className)}>{status.label}</span>
                    )}
                  </p>
                  <p className="mt-0.5 text-sm leading-snug text-ink-soft">{tool.description}</p>
                  <p className="mt-1.5 text-xs text-ink-soft">
                    Lets it answer: <span className="tone-text font-medium">“{tool.example}”</span>
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={tool.enabled}
                  aria-label={`${tool.name} tool`}
                  onClick={() => toggleTool(tool.id)}
                  className={cn(
                    'relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer',
                    tool.enabled ? 'bg-[var(--tone)]' : 'bg-slate-300'
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-4.5 w-4.5 rounded-full bg-white shadow-sm transition-transform',
                      tool.enabled ? 'translate-x-5.5' : 'translate-x-1'
                    )}
                  />
                </button>
              </div>
            </li>
          )
        })}
      </ul>

      <div className="flex items-center justify-between border-t border-slate-100 pt-3">
        <Button type="button" variant="outline" size="sm" onClick={onPrev} className="h-9 text-xs">
          <ArrowLeft className="h-3.5 w-3.5" />
          Previous
        </Button>
        <Button type="button" size="sm" onClick={onNext} className="h-9 text-xs">
          Next: Run path
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  )
}
