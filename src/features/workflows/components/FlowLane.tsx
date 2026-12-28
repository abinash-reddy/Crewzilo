import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDown,
  ArrowUp,
  Calculator,
  Check,
  ChevronDown,
  CircleAlert,
  Flag,
  Loader2,
  MessageSquareText,
  PenLine,
  Puzzle,
  Trash2,
} from 'lucide-react'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import { MarkdownOutput } from '@/components/ui/MarkdownOutput'
import type { ManagedAgent } from '@/features/agents/api/agentsApi'
import { formatDuration } from '@/features/executions/api/executionsApi'
import {
  FINISH_KEY,
  PREVIOUS_PLACEHOLDER,
  START_KEY,
  TASK_PLACEHOLDER,
  moveStep,
  newCalculatorStep,
  newTemplateStep,
  priceLabel,
  stepPlaceholder,
  type TeamFlow,
  type TeamStep,
} from '@/features/workflows/teamFlow'
import { getAgentAccent } from '@/lib/agentColors'
import { cn } from '@/lib/utils'

export type StepRunState = 'idle' | 'waiting' | 'running' | 'completed' | 'failed' | 'skipped'

export interface StepRunView {
  state: StepRunState
  text: string
  error: string | null
  durationMs: number | null
  costPaise: number
  /** The agent run behind an agent step, for its full log. */
  executionId: string | null
}

const IDLE: StepRunView = { state: 'idle', text: '', error: null, durationMs: null, costPaise: 0, executionId: null }

const STATE_LABEL: Record<StepRunState, string> = {
  idle: '',
  waiting: 'Waiting',
  running: 'Working',
  completed: 'Done',
  failed: 'Failed',
  skipped: 'Skipped',
}

function StateBadge({ view }: { view: StepRunView }) {
  if (view.state === 'idle') return null
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
        view.state === 'completed' && 'bg-live-soft text-live',
        view.state === 'running' && 'bg-gold-soft text-gold-deep',
        view.state === 'failed' && 'bg-danger-soft text-danger',
        (view.state === 'waiting' || view.state === 'skipped') && 'bg-mist text-ink-soft'
      )}
    >
      {view.state === 'running' && <Loader2 className="h-3 w-3 animate-spin" aria-hidden />}
      {view.state === 'completed' && <Check className="h-3 w-3" aria-hidden />}
      {view.state === 'failed' && <CircleAlert className="h-3 w-3" aria-hidden />}
      {STATE_LABEL[view.state]}
      {view.state === 'completed' && view.durationMs !== null && ` · ${formatDuration(view.durationMs)}`}
    </span>
  )
}

function FlowLink({ view }: { view: StepRunView }) {
  const state = view.state === 'running' ? 'running' : view.state === 'completed' ? 'done' : 'idle'
  return <div aria-hidden data-state={state} className="flow-link mx-auto h-7" />
}

/** What a finished step produced, or why it failed. */
function StepResult({ view }: { view: StepRunView }) {
  if (view.state === 'failed') {
    return (
      <p role="alert" className="mt-3 rounded-xl bg-danger-soft px-3 py-2.5 text-sm text-danger">
        {view.error ?? 'This step failed.'}
      </p>
    )
  }
  if (view.state !== 'completed' || !view.text) return null
  return (
    <details className="group mt-3 rounded-xl border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-semibold text-ink">
        What it produced
        <ChevronDown className="h-4 w-4 text-ink-soft transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <p className="max-h-64 overflow-y-auto whitespace-pre-wrap border-t border-line px-3 py-2.5 text-sm leading-relaxed text-ink">{view.text}</p>
      {view.executionId && (
        <p className="border-t border-line px-3 py-2 text-sm">
          <Link to={`/app/runs/${view.executionId}`} className="font-semibold text-ink underline">
            Open this agent run
          </Link>
        </p>
      )}
    </details>
  )
}

function InsertChips({ earlier, onInsert }: { earlier: TeamStep[]; onInsert: (text: string) => void }) {
  const chips = [
    { label: 'The task', value: TASK_PLACEHOLDER },
    { label: 'Previous result', value: PREVIOUS_PLACEHOLDER },
    ...earlier.map((s, i) => ({ label: `Result of step ${i + 1}`, value: stepPlaceholder(s.key) })),
  ]
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-ink-soft">Insert:</span>
      {chips.map((c) => (
        <button
          key={c.value}
          type="button"
          onClick={() => onInsert(c.value)}
          className="rounded-full border border-line bg-white px-2 py-0.5 text-xs font-semibold text-ink hover:border-ink cursor-pointer"
        >
          {c.label}
        </button>
      ))}
    </div>
  )
}

const fieldClass =
  'mt-1 w-full resize-y rounded-xl border border-line bg-white p-2.5 text-sm font-normal text-ink outline-none focus:border-ink placeholder:text-slate-400'

function StepCard({
  step,
  index,
  total,
  earlier,
  agents,
  view,
  locked,
  onChange,
  onMove,
  onRemove,
}: {
  step: TeamStep
  index: number
  total: number
  earlier: TeamStep[]
  agents: ManagedAgent[]
  view: StepRunView
  locked: boolean
  onChange: (patch: Partial<TeamStep>) => void
  onMove: (by: -1 | 1) => void
  onRemove: () => void
}) {
  const agent = step.kind === 'agent' ? agents.find((a) => a.id === step.agentId) : undefined
  const accent = getAgentAccent(agent ? agent.slug || agent.name : step.label)
  const tone = step.kind === 'template' ? 'tone-sky' : step.kind === 'calculator' ? 'tone-plum' : 'tone-teal'
  const Icon = step.kind === 'template' ? PenLine : step.kind === 'calculator' ? Calculator : Puzzle

  let badge: ReactNode
  if (step.kind === 'agent') {
    badge = (
      <AgentPortrait agent={agent ?? { name: step.label }} busy={view.state === 'running'} className="h-16 w-16 shrink-0" />
    )
  } else {
    badge = (
      <span className={cn('tone-solid flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl', tone)}>
        <Icon className="h-5 w-5" aria-hidden />
      </span>
    )
  }

  return (
    <div
      className={cn(
        'rounded-3xl border bg-white p-4 shadow-card transition-shadow sm:p-5',
        view.state === 'running' ? 'border-gold shadow-glow-gold' : view.state === 'failed' ? 'border-danger/50' : 'border-line'
      )}
      style={step.kind === 'agent' ? { borderTopWidth: 4, borderTopColor: accent.solid } : undefined}
    >
      <div className="flex items-start gap-3">
        {badge}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-ink-soft">
            Step {index + 1}
            {step.kind === 'agent' ? ' · Agent' : step.kind === 'template' ? ' · Text' : step.kind === 'calculator' ? ' · Calculator' : ' · Other'}
          </p>
          <h3 className="line-clamp-2 break-words font-brand text-lg font-bold leading-tight text-ink">{agent?.name ?? step.label}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {agent && (
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-xs font-semibold',
                  !agent.permissions.canEdit && agent.pricing.priceAda ? 'bg-gold-soft text-gold-deep' : 'bg-mist text-ink-soft'
                )}
              >
                {priceLabel(agent)}
              </span>
            )}
            <StateBadge view={view} />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onMove(-1)}
            disabled={locked || index === 0}
            aria-label={`Move step ${index + 1} up`}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-soft hover:border-ink hover:text-ink disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowUp className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => onMove(1)}
            disabled={locked || index === total - 1}
            aria-label={`Move step ${index + 1} down`}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-soft hover:border-ink hover:text-ink disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowDown className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={onRemove}
            disabled={locked}
            aria-label={`Remove step ${index + 1}`}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-soft hover:border-danger hover:text-danger disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>

      {step.kind === 'agent' && (
        <div className="mt-4 space-y-3">
          <label className="block text-sm font-semibold text-ink">
            Agent
            <select
              value={agent ? step.agentId : ''}
              disabled={locked}
              onChange={(e) => {
                const picked = agents.find((a) => a.id === e.target.value)
                if (picked) onChange({ agentId: picked.id, label: picked.name })
              }}
              className="mt-1 h-10 w-full rounded-xl border border-line bg-white px-2 text-sm font-normal text-ink outline-none focus:border-ink"
            >
              {!agent && <option value="">Choose an agent…</option>}
              {agents
                .filter((a) => a.status !== 'archived')
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} · {priceLabel(a)}
                  </option>
                ))}
            </select>
          </label>
          {!agent && step.agentId && (
            <p className="rounded-xl bg-wait-soft px-3 py-2 text-sm text-wait">
              The agent saved for this step is no longer available to you. Choose another one.
            </p>
          )}
          <label className="block text-sm font-semibold text-ink">
            What to tell it
            <textarea
              value={step.prompt}
              disabled={locked}
              onChange={(e) => onChange({ prompt: e.target.value })}
              rows={3}
              placeholder={index === 0 ? 'Leave empty to send it the task as it is.' : 'Leave empty to send it the previous result as it is.'}
              className={fieldClass}
            />
          </label>
          {!locked && <InsertChips earlier={earlier} onInsert={(v) => onChange({ prompt: `${step.prompt}${step.prompt && !/\s$/.test(step.prompt) ? ' ' : ''}${v}` })} />}
        </div>
      )}

      {step.kind === 'template' && (
        <div className="mt-4">
          <label className="block text-sm font-semibold text-ink">
            Text to write
            <textarea
              value={step.template}
              disabled={locked}
              onChange={(e) => onChange({ template: e.target.value })}
              rows={3}
              placeholder="Summary for the team: {{previous.text}}"
              className={fieldClass}
            />
          </label>
          {!locked && <InsertChips earlier={earlier} onInsert={(v) => onChange({ template: `${step.template}${v}` })} />}
          <p className="mt-1.5 text-xs text-ink-soft">No model is called here: the placeholders are filled in and the text is passed on.</p>
        </div>
      )}

      {step.kind === 'calculator' && (
        <div className="mt-4">
          <label className="block text-sm font-semibold text-ink">
            Calculation
            <input
              value={step.expression}
              disabled={locked}
              onChange={(e) => onChange({ expression: e.target.value })}
              placeholder="(1200 + 300) * 0.18"
              spellCheck={false}
              className="mt-1 h-10 w-full rounded-xl border border-line bg-white px-2.5 font-mono text-sm font-normal text-ink outline-none focus:border-ink"
            />
          </label>
          <p className="mt-1.5 text-xs text-ink-soft">
            Numbers and + − × ÷ with brackets. A placeholder works when the step before it produced only a number.
          </p>
        </div>
      )}

      {step.kind === 'other' && (
        <p className="mt-4 rounded-xl bg-mist px-3 py-2.5 text-sm text-ink-soft">
          This is a “{step.raw?.nodeType}” step made outside this builder. It is kept and runs as it was saved.
        </p>
      )}

      <StepResult view={view} />
    </div>
  )
}

/**
 * The team as one visible chain: the task at the top, each step in a card of
 * its agent's colour, the result at the bottom. While a run is going the links
 * between the cards flow and each card shows what it produced.
 */
export function FlowLane({
  flow,
  agents,
  task,
  locked,
  views,
  finalText,
  straight,
  onTask,
  onChange,
  onWantAgent,
}: {
  flow: TeamFlow
  agents: ManagedAgent[]
  task: string
  /** A run is in progress: nothing can be edited until it ends. */
  locked: boolean
  views: ReadonlyMap<string, StepRunView>
  finalText: string
  straight: boolean
  onTask: (value: string) => void
  onChange: (flow: TeamFlow) => void
  /** On small screens the library is another tab. */
  onWantAgent: () => void
}) {
  const [formatOpen, setFormatOpen] = useState(Boolean(flow.outputTemplate.trim()))
  const view = (key: string) => views.get(key) ?? IDLE
  const setSteps = (steps: TeamStep[]) => onChange({ ...flow, steps })
  const finish = view(FINISH_KEY)

  return (
    <section aria-label="Team flow" className="min-w-0">
      {!straight && (
        <p className="mb-3 rounded-2xl bg-wait-soft px-4 py-3 text-sm text-wait">
          This workflow has branches. They are listed here in running order; saving it from this screen joins the steps
          into one line.
        </p>
      )}

      <div className="tile-tone tone-gold rounded-3xl p-4 shadow-card sm:p-5">
        <div className="flex items-center gap-3">
          <span className="tone-solid flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
            <MessageSquareText className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="tone-text text-xs font-semibold">Start</p>
            <h3 className="font-brand text-lg font-bold leading-tight text-ink">The task</h3>
          </div>
          <StateBadge view={view(START_KEY)} />
        </div>
        <label className="mt-3 block text-sm font-semibold text-ink">
          What should the team do?
          <textarea
            id="team-task"
            value={task}
            disabled={locked}
            onChange={(e) => onTask(e.target.value)}
            rows={3}
            placeholder="Paste the notes, the email or the question the team should work on."
            className={fieldClass}
          />
        </label>
      </div>

      <ol className="m-0 list-none p-0">
        {flow.steps.map((step, i) => (
          <li key={step.key}>
            <FlowLink view={view(step.key)} />
            <StepCard
              step={step}
              index={i}
              total={flow.steps.length}
              earlier={flow.steps.slice(0, i)}
              agents={agents}
              view={view(step.key)}
              locked={locked}
              onChange={(patch) => setSteps(flow.steps.map((s) => (s.key === step.key ? { ...s, ...patch } : s)))}
              onMove={(by) => setSteps(moveStep(flow.steps, i, by))}
              onRemove={() => setSteps(flow.steps.filter((s) => s.key !== step.key))}
            />
          </li>
        ))}
      </ol>

      <div aria-hidden className="flow-link mx-auto h-7" />
      <div className="rounded-3xl border border-dashed border-line bg-white/70 p-4 text-center">
        <p className="text-sm font-semibold text-ink">{flow.steps.length === 0 ? 'Add the first step' : 'Add another step'}</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            disabled={locked}
            onClick={onWantAgent}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-white hover:bg-forge-deep disabled:opacity-40 cursor-pointer xl:hidden"
          >
            <Puzzle className="h-4 w-4" aria-hidden /> Agent
          </button>
          <p className="hidden h-10 items-center rounded-full bg-mist px-4 text-sm text-ink-soft xl:inline-flex">
            Pick an agent from the list to add it here
          </p>
          <button
            type="button"
            disabled={locked}
            onClick={() => setSteps([...flow.steps, newTemplateStep()])}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink disabled:opacity-40 cursor-pointer"
          >
            <PenLine className="h-4 w-4" aria-hidden /> Text
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={() => setSteps([...flow.steps, newCalculatorStep()])}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink disabled:opacity-40 cursor-pointer"
          >
            <Calculator className="h-4 w-4" aria-hidden /> Calculator
          </button>
        </div>
      </div>

      <FlowLink view={finish} />
      <section aria-label="Team result" className="tile-tone tone-teal rounded-3xl p-4 shadow-card sm:p-5">
        <div className="flex items-center gap-3">
          <span className="tone-solid flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
            <Flag className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="tone-text text-xs font-semibold">Finish</p>
            <h3 className="font-brand text-lg font-bold leading-tight text-ink">The result</h3>
          </div>
          <StateBadge view={finish} />
        </div>
        {finalText ? (
          <div className="mt-3 rounded-2xl border border-line bg-white p-3">
            <MarkdownOutput content={finalText} filename="team-result.md" />
          </div>
        ) : (
          <p className="mt-3 text-sm text-ink-soft">The last step’s result appears here when a run finishes.</p>
        )}
        <button
          type="button"
          onClick={() => setFormatOpen((v) => !v)}
          aria-expanded={formatOpen}
          className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-ink cursor-pointer"
        >
          Change how the result is written
          <ChevronDown className={cn('h-4 w-4 transition-transform', formatOpen && 'rotate-180')} aria-hidden />
        </button>
        {formatOpen && (
          <div className="mt-2">
            <textarea
              value={flow.outputTemplate}
              disabled={locked}
              onChange={(e) => onChange({ ...flow, outputTemplate: e.target.value })}
              rows={3}
              aria-label="Result template"
              placeholder="Leave empty to return the last step’s result as it is."
              className={fieldClass}
            />
            {!locked && (
              <InsertChips earlier={flow.steps} onInsert={(v) => onChange({ ...flow, outputTemplate: `${flow.outputTemplate}${v}` })} />
            )}
          </div>
        )}
      </section>
    </section>
  )
}
