import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Info, Loader2, Minus, Play, Plus, Search, Wrench } from 'lucide-react'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import { pageTitle } from '@/config/brand'
import { prepareTestRun } from '@/features/agent-builder/api/builderSync'
import { agentsApi, describeApiError } from '@/features/agents/api/agentsApi'
import { advisorApi, type Advice, type AgentSuggestion } from '@/features/advisor/advisorApi'
import {
  EXAMPLE_BUSINESSES,
  MAX_DESCRIPTION,
  MIN_DESCRIPTION,
  cleanRuns,
  draftFromIdea,
  monthlyAda,
} from '@/features/advisor/advisorPlan'
import { walletApi } from '@/features/wallet/api/walletApi'
import { cn } from '@/lib/utils'

/** Kept for this browser tab only, so coming back from a run does not lose the list. */
const STORE_KEY = 'advisor-last'

interface Saved {
  business: string
  advice: Advice
  runs: Record<string, number>
}

function loadSaved(): Saved | null {
  try {
    return JSON.parse(sessionStorage.getItem(STORE_KEY) ?? 'null') as Saved | null
  } catch {
    return null
  }
}

const CAST = ['Support desk', 'Invoice check', 'Stock units', 'Social post', 'Study tutor']

function RunsStepper({ name, value, onChange }: { name: string; value: number; onChange: (n: number) => void }) {
  const button = 'flex h-10 w-10 items-center justify-center text-ink-soft hover:text-ink disabled:opacity-40 cursor-pointer'
  return (
    <div className="flex items-center rounded-xl border border-line bg-white">
      <button type="button" className={button} disabled={value === 0} onClick={() => onChange(value - 1)} aria-label={`Fewer runs of ${name}`}>
        <Minus className="h-4 w-4" aria-hidden />
      </button>
      <input
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(cleanRuns(e.target.value))}
        aria-label={`Runs of ${name} in a month`}
        className="h-10 w-11 bg-transparent text-center text-sm font-bold tabular-nums text-ink outline-none focus-visible:underline"
      />
      <button type="button" className={button} onClick={() => onChange(value + 1)} aria-label={`More runs of ${name}`}>
        <Plus className="h-4 w-4" aria-hidden />
      </button>
    </div>
  )
}

function SuggestionCard({ item, best, onRun }: { item: AgentSuggestion; best: boolean; onRun: (task: string) => void }) {
  const { agent } = item
  const [task, setTask] = useState(item.firstTask)
  const price = agent.priceAda ? `${agent.priceAda} ADA per run` : 'Free'
  return (
    <li className="overflow-hidden rounded-3xl border border-line bg-white shadow-card">
      <div className="flex flex-col sm:flex-row">
        <AgentPortrait agent={agent} className="h-44 shrink-0 rounded-none sm:h-auto sm:w-48 [&_img]:mx-auto sm:[&_img]:h-48" />
        <div className="min-w-0 flex-1 p-5">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div className="min-w-0">
              <h3 className="font-brand text-xl font-bold leading-tight text-ink">
                <Link to={`/agents/${agent.id}`} className="hover:underline">
                  {agent.name}
                </Link>
              </h3>
              <p className="mt-0.5 text-sm text-ink-soft">
                {best ? 'Start with this one' : (agent.category ?? 'General')}
              </p>
            </div>
            <span className={cn('rounded-full px-3 py-1 text-sm font-bold', agent.priceAda ? 'bg-gold-soft text-gold-deep' : 'bg-live-soft text-live')}>
              {price}
            </span>
          </div>
          <p className="mt-3 text-[0.95rem] leading-relaxed text-ink">{item.reason}</p>
          {agent.tools.length > 0 && (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-soft">
              <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden /> Uses {agent.tools.join(', ').toLowerCase()}
            </p>
          )}
          <label className="mt-4 block text-sm font-semibold text-ink">
            {item.isExample ? 'Example task (change it to fit your business)' : 'First task for your business'}
            <textarea
              value={task}
              onChange={(e) => setTask(e.target.value)}
              rows={3}
              className="mt-1.5 w-full resize-y rounded-xl border border-line bg-mist/60 p-3 text-sm font-normal leading-relaxed text-ink outline-none focus:border-ink focus:bg-white"
            />
          </label>
          <button
            type="button"
            onClick={() => onRun(task)}
            disabled={!task.trim()}
            className="btn-gold mt-3 inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            <Play className="h-4 w-4" aria-hidden /> Give {agent.name} this task
          </button>
        </div>
      </div>
    </li>
  )
}

/**
 * The person describes a business; the server picks from the published agents,
 * says why each fits and writes a first task. Prices are the agents' own.
 */
export function AdvisorPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [saved] = useState(loadSaved)
  const [business, setBusiness] = useState(saved?.business ?? '')
  const [asked, setAsked] = useState(saved?.business ?? '')
  const [advice, setAdvice] = useState<Advice | null>(saved?.advice ?? null)
  const [runs, setRuns] = useState<Record<string, number>>(saved?.runs ?? {})
  const [formError, setFormError] = useState<string | null>(null)
  const resultsRef = useRef<HTMLHeadingElement>(null)
  const focusResults = useRef(false)

  useEffect(() => {
    document.title = pageTitle('Find my agents')
  }, [])

  // Moves to fresh results once they are on the page; advice restored from storage leaves focus alone.
  useEffect(() => {
    if (!advice || !focusResults.current) return
    focusResults.current = false
    resultsRef.current?.focus()
  }, [advice])

  useEffect(() => {
    if (!advice) return
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify({ business: asked, advice, runs } satisfies Saved))
    } catch {
      // Storage may be blocked; the page still works.
    }
  }, [advice, asked, runs])

  const rate = useQuery({ queryKey: ['wallet-topup-options'], queryFn: walletApi.getTopUpOptions, staleTime: 60_000, retry: false })
  const categories = useQuery({ queryKey: ['agent-categories'], queryFn: () => agentsApi.listCategories(), staleTime: 5 * 60_000 })

  const suggest = useMutation({
    mutationFn: (text: string) => advisorApi.suggest(text),
    onSuccess: (result, text) => {
      setAdvice(result)
      setAsked(text)
      setRuns(Object.fromEntries(result.suggestions.map((s) => [s.agent.id, 0])))
      create.reset()
      focusResults.current = true
    },
  })

  const create = useMutation({
    mutationFn: async () => {
      const idea = advice?.customAgent
      if (!idea || !categories.data) throw new Error('The agent could not be prepared.')
      const prepared = await prepareTestRun(null, draftFromIdea(idea, asked), categories.data.categories)
      return { id: prepared.agentId, task: idea.firstTask }
    },
    onSuccess: async ({ id, task }) => {
      await queryClient.invalidateQueries({ queryKey: ['library-my-agents'] })
      navigate(`/app/run/${id}`, { state: { task } })
    },
  })

  const ask = (text: string) => {
    const clean = text.trim()
    setFormError(null)
    if (clean.length < MIN_DESCRIPTION) return setFormError('Write at least one sentence about what you do and what takes your time.')
    if (!suggest.isPending) suggest.mutate(clean)
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    ask(business)
  }

  const total = useMemo(() => (advice ? monthlyAda(advice.suggestions, runs) : 0), [advice, runs])
  const priced = advice?.suggestions.filter((s) => s.agent.priceAda) ?? []

  return (
    <div className="space-y-7">
      <header className="stage hero-panel relative isolate overflow-hidden rounded-3xl px-5 pb-6 pt-7 shadow-soft sm:px-8 sm:pt-9">
        <div className="grid items-end gap-6 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="max-w-3xl">
            <h1 className="type-display text-white">What does your business do?</h1>
            <p className="type-lede mt-3 text-white/85">
              Describe it the way you would to a new colleague. You get the agents that suit it, a first task for each and
              what every run costs.
            </p>
          </div>
          <div aria-hidden className="hidden items-end lg:flex">
            {CAST.map((name, i) => (
              <AgentPortrait key={name} agent={{ name }} bare className={cn('-ml-7 first:ml-0', i === 2 ? 'h-36 w-36' : 'h-28 w-28')} />
            ))}
          </div>
        </div>

        <form onSubmit={onSubmit} className="mt-6 rounded-2xl bg-white p-3 text-ink shadow-lift sm:p-4">
          <label htmlFor="business" className="sr-only">
            Your business
          </label>
          <textarea
            id="business"
            value={business}
            onChange={(e) => setBusiness(e.target.value)}
            maxLength={MAX_DESCRIPTION}
            rows={4}
            placeholder="We are a … We sell … What takes most of our time is …"
            aria-describedby={formError ? 'business-error' : undefined}
            className="w-full resize-y bg-transparent p-2 text-base leading-relaxed text-ink outline-none placeholder:text-ink-soft"
          />
          <div className="flex flex-col gap-3 border-t border-line pt-3 md:flex-row md:items-center md:justify-between">
            <div role="group" aria-label="Fill in an example" className="flex flex-wrap items-center gap-1.5">
              <span className="px-1 text-sm text-ink-soft">Try:</span>
              {EXAMPLE_BUSINESSES.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => {
                    setBusiness(ex.text)
                    setFormError(null)
                  }}
                  className="h-9 rounded-full border border-line px-3 text-sm font-semibold text-ink hover:border-ink cursor-pointer"
                >
                  {ex.label}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={suggest.isPending}
              className="btn-gold inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl px-6 text-[0.95rem] font-bold disabled:opacity-70 cursor-pointer"
            >
              {suggest.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Search className="h-4 w-4" aria-hidden />}
              {suggest.isPending ? 'Choosing agents…' : 'Find my agents'}
            </button>
          </div>
        </form>
        {formError && (
          <p id="business-error" role="alert" className="mt-3 rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-danger">
            {formError}
          </p>
        )}
      </header>

      {suggest.isError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-danger-soft px-5 py-4 text-sm text-danger">
          <span className="min-w-0 flex-1">{describeApiError(suggest.error, 'The agents could not be chosen.')}</span>
          <button type="button" onClick={() => ask(business)} className="font-semibold underline underline-offset-2 cursor-pointer">
            Try again
          </button>
        </div>
      )}

      {suggest.isPending ? (
        <div role="status" className="flex flex-col items-center rounded-3xl border border-line bg-white px-6 py-10 text-center shadow-card">
          <div aria-hidden className="flex">
            {CAST.slice(0, 4).map((name) => (
              <AgentPortrait key={name} agent={{ name }} bare busy className="h-24 w-24 sm:h-28 sm:w-28" />
            ))}
          </div>
          <p className="mt-3 font-brand text-xl font-bold text-ink">Reading your description</p>
          <p className="mt-1 text-sm text-ink-soft">Comparing it with every published agent. This usually takes under fifteen seconds.</p>
        </div>
      ) : advice && advice.suggestions.length === 0 ? (
        <div className="rounded-3xl border border-line bg-white p-8 text-center shadow-card">
          <h2 ref={resultsRef} tabIndex={-1} className="font-brand text-xl font-bold text-ink outline-none">
            No agent matched that description
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">
            Say what you sell, who buys it and which jobs take your time. You can also look through all agents yourself.
          </p>
          <Link to="/marketplace" className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-ink px-5 text-sm font-semibold text-white">
            See all agents
          </Link>
        </div>
      ) : advice ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
          <section aria-labelledby="advisor-results" className="min-w-0">
            <h2 id="advisor-results" ref={resultsRef} tabIndex={-1} className="type-title text-ink outline-none">
              {advice.suggestions.length === 1 ? 'One agent for you' : `${advice.suggestions.length} agents for you`}
            </h2>
            {advice.summary && <p className="mt-1.5 max-w-3xl text-[0.95rem] leading-relaxed text-ink-soft">{advice.summary}</p>}
            {advice.source === 'keywords' && (
              <p className="mt-3 flex items-start gap-2 rounded-xl bg-wait-soft px-4 py-3 text-sm text-wait">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                The AI model could not answer just now, so these were matched by the words in your description. Try again in
                a minute for reasons and tasks written for you.
              </p>
            )}
            <ol className="mt-4 space-y-4">
              {advice.suggestions.map((item, i) => (
                <SuggestionCard
                  key={`${asked}-${item.agent.id}`}
                  item={item}
                  best={i === 0}
                  onRun={(task) => navigate(`/app/run/${item.agent.id}`, { state: { task } })}
                />
              ))}
            </ol>
          </section>

          <aside className="space-y-5 xl:sticky xl:top-20">
            <section aria-labelledby="advisor-cost" className="tone-gold tile-tone rounded-3xl p-5 shadow-card">
              <h2 id="advisor-cost" className="font-brand text-lg font-bold text-ink">What it would cost</h2>
              {priced.length === 0 ? (
                <p className="mt-2 text-sm text-ink-soft">All of these agents are free to run.</p>
              ) : (
                <>
                  <p className="mt-1 text-sm text-ink-soft">No subscription. Enter how often you would use each one in a month.</p>
                  <ul className="mt-4 space-y-3">
                    {priced.map((s) => (
                      <li key={s.agent.id} className="flex items-center justify-between gap-3">
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-ink">{s.agent.name}</span>
                          <span className="block text-sm text-ink-soft">{s.agent.priceAda} ADA a run</span>
                        </span>
                        <RunsStepper
                          name={s.agent.name}
                          value={runs[s.agent.id] ?? 0}
                          onChange={(n) => setRuns((r) => ({ ...r, [s.agent.id]: cleanRuns(n) }))}
                        />
                      </li>
                    ))}
                  </ul>
                  <div aria-live="polite" className="mt-4 border-t border-gold/40 pt-4">
                    <p className="font-brand text-3xl font-extrabold tabular-nums text-ink">{total} ADA</p>
                    <p className="mt-0.5 text-sm text-ink-soft">
                      a month
                      {rate.data ? `, or ₹${(total * rate.data.adaInrRate).toFixed(0)} in credits at this server's fixed test rate` : ''}
                    </p>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                    ADA is the money of the Cardano network. You pay for one run at a time, with credits or with ADA, and only
                    when the run finishes. <Link to="/app/wallet" className="font-semibold text-ink underline underline-offset-2">How paying works</Link>
                  </p>
                </>
              )}
            </section>

            {advice.customAgent && (
              <section aria-labelledby="advisor-custom" className="tone-plum tile-tone rounded-3xl p-5 shadow-card">
                <div className="flex items-center gap-3">
                  <AgentPortrait agent={{ name: advice.customAgent.name, category: 'business' }} className="h-20 w-20 shrink-0" />
                  <div className="min-w-0">
                    <h2 id="advisor-custom" className="font-brand text-lg font-bold leading-tight text-ink">{advice.customAgent.name}</h2>
                    <p className="text-sm text-ink-soft">Made for your business</p>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-ink">{advice.customAgent.job}</p>
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer font-semibold text-ink">Read its instructions</summary>
                  <p className="mt-2 max-h-48 overflow-y-auto whitespace-pre-line rounded-xl bg-white/80 p-3 leading-relaxed text-ink-soft">
                    {advice.customAgent.instructions}
                  </p>
                </details>
                {create.isError && (
                  <p role="alert" className="mt-3 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
                    {describeApiError(create.error, 'The agent could not be created.')}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => create.mutate()}
                  disabled={create.isPending || !categories.data}
                  className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink text-sm font-semibold text-white hover:bg-forge-deep disabled:opacity-60 cursor-pointer"
                >
                  {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <ArrowRight className="h-4 w-4" aria-hidden />}
                  {create.isPending ? 'Creating…' : 'Create this agent'}
                </button>
                <p className="mt-2 text-sm text-ink-soft">It is saved to your account, private and free for you to run.</p>
              </section>
            )}
          </aside>
        </div>
      ) : null}
    </div>
  )
}
