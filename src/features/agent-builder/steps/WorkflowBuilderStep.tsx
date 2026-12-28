import { ArrowLeft, ArrowRight, Check, CircleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAgentBuilderStore } from '@/features/agent-builder/store/useAgentBuilderStore'
import type { BuilderStep } from '@/features/agent-builder/types/builderTypes'
import { cn } from '@/lib/utils'

interface WorkflowBuilderStepProps {
  validationError: string | null
  onPrev: () => void
  onNext: () => void
  onEdit: (step: BuilderStep) => void
}

/**
 * Step 4: a last look at the run path before pricing. It checks what a run
 * needs (a name, a job, a model) against the draft; the diagram beside it
 * shows the same path in full.
 */
export function WorkflowBuilderStep({ validationError, onPrev, onNext, onEdit }: WorkflowBuilderStepProps) {
  const draft = useAgentBuilderStore((s) => s.draft)
  const tools = draft.tools.filter((t) => t.enabled)

  const checks: { ok: boolean; label: string; detail: string; step: BuilderStep }[] = [
    {
      ok: draft.name.trim().length >= 2,
      label: 'It has a name',
      detail: draft.name.trim() || 'Give the agent a name.',
      step: 1,
    },
    {
      ok: draft.systemInstructions.trim().length > 0,
      label: 'It knows its job',
      detail: draft.systemInstructions.trim() ? 'Instructions are written.' : 'Write what the agent should do.',
      step: 2,
    },
    {
      ok: Boolean(draft.modelProvider && draft.modelVariant),
      label: 'A model answers',
      detail: `${draft.modelProvider} · ${draft.modelVariant}`,
      step: 2,
    },
    {
      ok: true,
      label: tools.length === 0 ? 'It works without tools' : `It may use ${tools.length} ${tools.length === 1 ? 'tool' : 'tools'}`,
      detail: tools.length === 0 ? 'The model answers on its own.' : tools.map((t) => t.name).join(', '),
      step: 3,
    },
  ]

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-base font-bold text-ink">4. Run path</h2>
        <p className="text-xs text-slate-500">Check how a run will go. Press Test agent to try it for real before you publish.</p>
      </div>

      {validationError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{validationError}</div>
      )}

      <ul className="space-y-2">
        {checks.map((c) => (
          <li key={c.label} className="flex items-start gap-3 rounded-xl border border-line bg-white p-3">
            <span
              className={cn(
                'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
                c.ok ? 'bg-live-soft text-live' : 'bg-wait-soft text-wait'
              )}
            >
              {c.ok ? <Check className="h-3.5 w-3.5" aria-hidden /> : <CircleAlert className="h-3.5 w-3.5" aria-hidden />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink">{c.label}</span>
              <span className="block truncate text-sm text-ink-soft">{c.detail}</span>
            </span>
            {!c.ok && (
              <button type="button" onClick={() => onEdit(c.step)} className="shrink-0 text-sm font-semibold text-ink underline cursor-pointer">
                Fix
              </button>
            )}
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between border-t border-slate-100 pt-3">
        <Button type="button" variant="outline" size="sm" onClick={onPrev} className="h-9 text-xs">
          <ArrowLeft className="h-3.5 w-3.5" />
          Previous
        </Button>
        <Button type="button" size="sm" onClick={onNext} className="h-9 text-xs">
          Next: Pricing
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  )
}
