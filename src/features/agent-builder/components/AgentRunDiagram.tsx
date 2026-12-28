import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Brain, Coins, Flag, MessageSquareText, ScrollText, Users, Wrench } from 'lucide-react'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import { useAgentBuilderStore } from '@/features/agent-builder/store/useAgentBuilderStore'
import type { BuilderStep } from '@/features/agent-builder/types/builderTypes'
import { executionsApi } from '@/features/executions/api/executionsApi'
import { cn } from '@/lib/utils'

function Stage({
  tone,
  icon,
  kicker,
  title,
  children,
  step,
  onEdit,
}: {
  tone: string
  icon: ReactNode
  kicker: string
  title: string
  children: ReactNode
  /** Which studio step edits this part. */
  step?: BuilderStep
  onEdit: (step: BuilderStep) => void
}) {
  return (
    <li className={cn('tile-tone rounded-2xl p-4', tone)}>
      <div className="flex items-start gap-3">
        <span className="tone-solid flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">{icon}</span>
        <div className="min-w-0 flex-1">
          <p className="tone-text text-xs font-semibold">{kicker}</p>
          <h3 className="font-brand text-base font-bold leading-tight text-ink">{title}</h3>
          <div className="mt-1.5 text-sm leading-relaxed text-ink-soft">{children}</div>
        </div>
        {step && (
          <button
            type="button"
            onClick={() => onEdit(step)}
            className="shrink-0 rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-ink hover:border-ink cursor-pointer"
          >
            Edit
          </button>
        )}
      </div>
    </li>
  )
}

const Join = () => <li aria-hidden className="flow-link mx-auto h-5 list-none" />

/**
 * How this agent will actually run, read from the draft: what comes in, what
 * it is told, which model answers, which tools it may call and what a run
 * costs. It replaces a free-form canvas that the engine never read.
 */
export function AgentRunDiagram({ onEdit, agentId }: { onEdit: (step: BuilderStep) => void; agentId: string | null }) {
  const draft = useAgentBuilderStore((s) => s.draft)
  const caps = useQuery({ queryKey: ['execution-capabilities'], queryFn: () => executionsApi.capabilities(), staleTime: 60_000 })
  // A tool that waits for a server key is listed with the ones that cannot run yet.
  const waiting = new Set(caps.data?.toolsNeedingSetup ?? [])
  const runnable = caps.data?.engineReachable ? new Set(caps.data.supportedTools.filter((t) => !waiting.has(t))) : null

  const enabled = draft.tools.filter((t) => t.enabled)
  const ready = runnable ? enabled.filter((t) => runnable.has(t.id)) : enabled
  const notReady = runnable ? enabled.filter((t) => !runnable.has(t.id)) : []
  const instructions = draft.systemInstructions.trim()
  const price = draft.pricingTier === 'free' ? null : Number(draft.priceAda)

  return (
    <section aria-labelledby="run-path-title" className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card sm:p-5">
      <div className="flex items-center gap-3">
        <AgentPortrait agent={{ name: draft.name, category: draft.category }} className="h-16 w-16 shrink-0" />
        <div className="min-w-0">
          <h2 id="run-path-title" className="font-brand text-lg font-bold leading-tight text-ink">
            How {draft.name.trim() || 'your agent'} runs
          </h2>
          <p className="text-sm text-ink-soft">Every run follows these steps, in this order.</p>
        </div>
      </div>

      <ol className="m-0 mt-4 list-none p-0">
        <Stage tone="tone-gold" icon={<MessageSquareText className="h-5 w-5" aria-hidden />} kicker="1 · Comes in" title="The task" onEdit={onEdit}>
          A message from the person running it, or from the step before it in an agent team.
        </Stage>
        <Join />
        <Stage tone="tone-sky" icon={<ScrollText className="h-5 w-5" aria-hidden />} kicker="2 · Its job" title="Your instructions" step={2} onEdit={onEdit}>
          {instructions ? (
            <span className="line-clamp-3">“{instructions}”</span>
          ) : (
            <span className="text-wait">No instructions yet. Tell the agent what its job is.</span>
          )}
          <span className="mt-1 block text-xs">
            Voice: {draft.personality}. Answers in {draft.responseFormat}.
          </span>
          {draft.knowledge.trim() && (
            <span className="mt-1 block text-xs">
              Plus your reference notes ({draft.knowledge.trim().length.toLocaleString('en-US')} characters), read on every run.
            </span>
          )}
        </Stage>
        <Join />
        <Stage tone="tone-plum" icon={<Brain className="h-5 w-5" aria-hidden />} kicker="3 · Thinks" title={`${draft.modelProvider} · ${draft.modelVariant}`} step={2} onEdit={onEdit}>
          Temperature {draft.temperature}, up to {draft.maxTokens.toLocaleString()} tokens per answer. If this provider’s key
          is missing or rejected, the run says so and names the model that answered instead.
        </Stage>
        <Join />
        <Stage tone="tone-teal" icon={<Wrench className="h-5 w-5" aria-hidden />} kicker="4 · May use" title={enabled.length === 0 ? 'No tools' : `${enabled.length} ${enabled.length === 1 ? 'tool' : 'tools'}`} step={3} onEdit={onEdit}>
          {enabled.length === 0 ? (
            'The model answers on its own. Turn on a tool if the job needs one.'
          ) : (
            <span className="flex flex-wrap gap-1.5">
              {ready.map((t) => (
                <span key={t.id} className="tone-chip rounded-full px-2 py-0.5 text-xs font-semibold">
                  {t.name}
                </span>
              ))}
              {notReady.map((t) => (
                <span key={t.id} className="rounded-full bg-wait-soft px-2 py-0.5 text-xs font-semibold text-wait">
                  {t.name} · not available in runs yet
                </span>
              ))}
            </span>
          )}
        </Stage>
        <Join />
        <Stage tone="tone-lime" icon={<Flag className="h-5 w-5" aria-hidden />} kicker="5 · Goes out" title="The answer" onEdit={onEdit}>
          Returned to the runner with every step, tool call and log line recorded.
        </Stage>
        <Join />
        <Stage tone="tone-coral" icon={<Coins className="h-5 w-5" aria-hidden />} kicker="Price" title={price && price > 0 ? `${price} ADA per run` : 'Free to run'} step={5} onEdit={onEdit}>
          {price && price > 0
            ? 'Charged to whoever runs it, from their credits or with Cardano, only when the run finishes. You always run your own agent free.'
            : 'Nobody is charged for running this agent.'}
        </Stage>
      </ol>

      <div className="mt-5 flex items-start gap-3 rounded-2xl bg-ink p-4 text-white">
        <Users className="mt-0.5 h-5 w-5 shrink-0 text-gold-bright" aria-hidden />
        <div className="min-w-0 text-sm">
          <p className="font-semibold">Need more than one agent?</p>
          <p className="mt-0.5 text-white/70">Chain this agent with others in an agent team: each one hands its result to the next.</p>
          <Link
            to={agentId ? `/dev/workflows?agent=${agentId}` : '/dev/workflows'}
            className="mt-2 inline-block font-semibold text-gold-bright underline"
          >
            {agentId ? 'Build a team with this agent' : 'Open the team builder'}
          </Link>
        </div>
      </div>
    </section>
  )
}
