import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Brain, Check, FileText, Loader2, Play, ShieldCheck, Square, Wrench, X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import { EASE_OUT } from '@/components/motion/ease'
import { MarkdownOutput } from '@/components/ui/MarkdownOutput'
import { getBusinessAgentBySlug } from '@/data/businessAgents'
import type { MarketplaceAgentDetail } from '@/features/agents/api/agentsApi'
import { explainFailure, isTerminalStatus } from '@/features/executions/api/executionsApi'
import { PayToRunDialog } from '@/features/executions/components/PayToRunDialog'
import { RunPaymentNote } from '@/features/executions/components/RunPaymentNote'
import { useLiveRun } from '@/features/executions/hooks/useLiveRun'
import { cn } from '@/lib/utils'

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? 'http://localhost:4000/api/v1'
const GUEST_MAX_CHARS = 2000

interface RunStep {
  name: string
  type: string
  status: string
  durationMs?: number | null
}

interface GuestResult {
  outputText: string
  steps: RunStep[]
  durationMs: number
  guestRunsRemaining: number
}

type PanelAgent = Pick<MarketplaceAgentDetail, 'id' | 'name' | 'slug' | 'category' | 'pricing' | 'starterPrompts' | 'tools'>

/** What each engine step means to the person waiting for it. */
function stepLabel(step: RunStep, tools: PanelAgent['tools']): string {
  const running = step.status === 'running'
  if (step.type === 'validation') return running ? 'Checking the task' : 'Task checked'
  if (step.type === 'tool') {
    const key = step.name.replace(/^Tool:\s*/, '')
    const tool = tools.find((t) => t.toolKey === key)?.toolName ?? key
    return running ? `Using ${tool}` : `Used ${tool}`
  }
  if (step.type === 'output') return 'Answer ready'
  return running ? 'Thinking' : 'Thought it through'
}

const STEP_ICON = { validation: ShieldCheck, llm: Brain, tool: Wrench, output: FileText } as const

function Steps({ steps, tools }: { steps: RunStep[]; tools: PanelAgent['tools'] }) {
  const reduceMotion = useReducedMotion()
  return (
    <ol aria-label="Steps of this run" className="flex flex-wrap gap-2">
      <AnimatePresence initial={false}>
        {steps.map((step, i) => {
          const Icon = STEP_ICON[step.type as keyof typeof STEP_ICON] ?? Brain
          const running = step.status === 'running'
          const failed = step.status === 'failed' || step.status === 'timed_out'
          return (
            <motion.li
              key={i}
              initial={reduceMotion ? false : { opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25, ease: EASE_OUT }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium',
                failed ? 'bg-rose-50 text-rose-700' : running ? 'bg-gold-soft text-ink' : 'bg-mist text-ink'
              )}
            >
              {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : failed ? <X className="h-3.5 w-3.5" aria-hidden /> : <Icon className="h-3.5 w-3.5" aria-hidden />}
              {stepLabel(step, tools)}
              {typeof step.durationMs === 'number' && step.durationMs >= 100 && (
                <span className="font-normal text-ink-soft">{(step.durationMs / 1000).toFixed(1)} s</span>
              )}
            </motion.li>
          )
        })}
      </AnimatePresence>
    </ol>
  )
}

/**
 * Runs the agent right on its page. Signed in, this is an ordinary run: paid
 * for if the agent has a price, saved in the history. Without an account it
 * uses one of the day's free runs, on the same engine and models.
 */
export function AgentRunPanel({ agent, signedIn }: { agent: PanelAgent; signedIn: boolean }) {
  const form = getBusinessAgentBySlug(agent.slug)
  const starters = agent.starterPrompts ?? []
  const [fields, setFields] = useState<Record<string, string>>(() => ({ ...form?.examples[0]?.values }))
  const [task, setTask] = useState(starters[0] ?? '')
  const [formError, setFormError] = useState<string | null>(null)
  const [guestBusy, setGuestBusy] = useState(false)
  const [guest, setGuest] = useState<GuestResult | null>(null)
  const { run, active } = useLiveRun()

  const execution = run.execution?.agent.id === agent.id ? run.execution : null
  const busy = guestBusy || run.submitting || (active && Boolean(execution))
  const price = agent.pricing.priceAda && agent.pricing.priceAda > 0 ? agent.pricing.priceAda : null

  const message = form
    ? form.inputFields
        .map((f) => [f.label.replace(/\s*\(.*\)$/, ''), (fields[f.key] ?? '').trim()])
        .filter(([, value]) => value)
        .map(([label, value]) => `${label}: ${value}`)
        .join('\n\n')
    : task.trim()

  const runAsGuest = async () => {
    setGuestBusy(true)
    setGuest(null)
    try {
      const res = await fetch(`${API_BASE}/public/agents/${agent.id}/try`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: message }),
      })
      const json = (await res.json()) as { data?: GuestResult; error?: { message?: string } }
      if (!res.ok || !json.data) throw new Error(json.error?.message ?? 'The agent could not finish this run. Please run it again.')
      setGuest(json.data)
    } catch (err) {
      setFormError(err instanceof TypeError ? 'The server could not be reached. Check that it is running, then try again.' : (err as Error).message)
    } finally {
      setGuestBusy(false)
    }
  }

  const start = () => {
    setFormError(null)
    if (!message) return setFormError(`Write a task for ${agent.name} first.`)
    if (signedIn) return void run.submit({ agentId: agent.id, message })
    if (message.length > GUEST_MAX_CHARS) return setFormError(`Without an account a task can have ${GUEST_MAX_CHARS} characters. Sign in for longer ones.`)
    void runAsGuest()
  }

  const finished = execution ? isTerminalStatus(execution.status) : Boolean(guest)
  const failed = execution !== null && finished && execution.status !== 'completed'
  const answer = signedIn ? (execution?.output?.text ?? (execution && active ? run.streamText : '')) : (guest?.outputText ?? '')
  const steps: RunStep[] = signedIn ? (execution ? run.steps : []) : (guest?.steps ?? [])
  const error = formError ?? (signedIn ? run.submitError : null)
  const fieldClass = 'w-full rounded-xl border border-line bg-white px-3.5 text-[0.95rem] text-ink outline-none focus:border-ink'

  return (
    <section aria-label={`Run ${agent.name}`} className="overflow-hidden rounded-3xl border border-line bg-white shadow-card">
      <div className="p-5 sm:p-7">
        <h2 className="type-title text-ink">Give {agent.name} a task</h2>
        <p className="mt-1.5 text-[0.95rem] text-ink-soft">
          {signedIn
            ? 'It starts working as soon as you press Run. The answer is saved in your runs.'
            : 'It starts working as soon as you press Run. You have a few free runs a day before you need an account.'}
        </p>

        <div className="mt-5 space-y-4">
          {form ? (
            form.inputFields.map((f) => (
              <label key={f.key} className="block text-sm font-semibold text-ink">
                {f.label.replace(/\s*\(.*\)$/, '')}
                {f.type === 'textarea' ? (
                  <textarea
                    rows={4}
                    value={fields[f.key] ?? ''}
                    onChange={(e) => setFields((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    placeholder={f.placeholder}
                    className={cn(fieldClass, 'mt-1.5 resize-y py-3 font-normal leading-relaxed')}
                  />
                ) : f.type === 'select' ? (
                  <select
                    value={fields[f.key] ?? f.options?.[0] ?? ''}
                    onChange={(e) => setFields((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    className={cn(fieldClass, 'mt-1.5 h-11 font-normal')}
                  >
                    {(f.options ?? []).map((opt) => (
                      <option key={opt}>{opt}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={fields[f.key] ?? ''}
                    onChange={(e) => setFields((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    placeholder={f.placeholder}
                    className={cn(fieldClass, 'mt-1.5 h-11 font-normal')}
                  />
                )}
              </label>
            ))
          ) : (
            <label className="block text-sm font-semibold text-ink">
              Your task
              <textarea
                rows={4}
                value={task}
                onChange={(e) => setTask(e.target.value)}
                placeholder={`Tell ${agent.name} what you need`}
                className={cn(fieldClass, 'mt-1.5 resize-y py-3 font-normal leading-relaxed')}
              />
            </label>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" disabled={busy} onClick={start} className="btn-gold h-12 cursor-pointer px-7 text-base disabled:cursor-not-allowed disabled:opacity-60">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Play className="h-4 w-4 fill-current" aria-hidden />}
            {busy ? `${agent.name} is working` : `Run ${agent.name}`}
          </button>
          {signedIn && active && execution && (
            <button type="button" onClick={() => void run.cancel()} disabled={run.cancelling || execution.cancelRequested} className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-full border border-line px-5 text-sm font-semibold text-ink hover:border-ink disabled:opacity-50">
              <Square className="h-3.5 w-3.5" aria-hidden /> Stop
            </button>
          )}
          <span className="text-sm text-ink-soft">
            {!signedIn ? 'Free to try' : price ? `${price} ADA for this run. You choose how to pay next.` : 'Free to run'}
          </span>
        </div>

        {error && (
          <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {error}
          </p>
        )}
      </div>

      {(busy || execution || guest) && (
        <div aria-live="polite" className="border-t border-line bg-mist/50 p-5 sm:p-7">
          <div className="flex items-start gap-4">
            <AgentPortrait agent={agent} busy={busy} className="h-16 w-16 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-brand text-lg font-bold text-ink">
                {finished && !failed && <Check className="h-5 w-5 text-forge-bright" aria-hidden />}
                {failed ? `${agent.name} could not finish` : finished ? `${agent.name} is done` : execution?.status === 'queued' ? 'Starting' : `${agent.name} is working`}
              </p>
              <div className="mt-2">
                <Steps steps={steps} tools={agent.tools} />
              </div>
              {execution && (
                <div className="mt-2 empty:hidden">
                  <RunPaymentNote executionId={execution.id} status={execution.status} />
                </div>
              )}
            </div>
          </div>

          {failed && (
            <p className="mt-4 text-sm text-ink">
              {(execution.error && explainFailure(execution.error.code)) ?? execution.error?.message ?? 'The run stopped before it finished.'} You were not charged. Press Run to try again.
            </p>
          )}
          {answer && !failed && (
            <div className="mt-5 rounded-2xl border border-line bg-white p-5">
              <MarkdownOutput content={answer} filename={`${agent.slug}-answer.md`} />
            </div>
          )}
          {finished && execution && (
            <Link to="/app/runs" className="link-draw mt-4 inline-block text-sm font-semibold text-ink">See every step and log of this run</Link>
          )}
          {guest && (
            <p className="mt-4 text-sm text-ink-soft">
              {guest.guestRunsRemaining} free {guest.guestRunsRemaining === 1 ? 'run' : 'runs'} left today.{' '}
              <Link to="/auth/signup" className="font-semibold text-ink underline underline-offset-4">Create an account</Link> to keep your answers.
            </p>
          )}
        </div>
      )}

      {run.quote && <PayToRunDialog quote={run.quote} onPay={run.payAndRun} onClose={run.dismissQuote} />}
    </section>
  )
}
