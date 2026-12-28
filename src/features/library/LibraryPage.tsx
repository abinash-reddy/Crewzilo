import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowRight, Check, Loader2, Play, SlidersHorizontal, Wrench } from 'lucide-react'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import { PageHero } from '@/components/ui/PageHero'
import { pageTitle } from '@/config/brand'
import { STARTER_AGENTS, type AgentTemplate } from '@/features/agent-builder/data/agentTemplates'
import { useAgentBuilderStore } from '@/features/agent-builder/store/useAgentBuilderStore'
import { agentsApi, describeApiError } from '@/features/agents/api/agentsApi'
import { addStarterAgent, addStarterTeam, ownedCopy } from '@/features/library/addStarter'
import { TEAM_TEMPLATES, agentsNeeded, type TeamTemplate } from '@/features/library/teamTemplates'
import { cn } from '@/lib/utils'

type Tab = 'agents' | 'teams'

const listNames = (names: string[]) =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

/**
 * Ready-made agents and agent teams. Using one copies it into the person's own
 * account (private and free to run) and opens it, ready to try.
 */
export function LibraryPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab: Tab = searchParams.get('tab') === 'teams' ? 'teams' : 'agents'
  const [category, setCategory] = useState('All')
  const [busy, setBusy] = useState<string | null>(null)
  const [failure, setFailure] = useState<{ id: string; text: string } | null>(null)

  useEffect(() => {
    document.title = pageTitle('Ready-made')
  }, [])

  const mineQuery = useQuery({
    queryKey: ['library-my-agents'],
    queryFn: () => agentsApi.list({ scope: 'mine', limit: 100 }),
  })
  const categoriesQuery = useQuery({
    queryKey: ['agent-categories'],
    queryFn: () => agentsApi.listCategories(),
    staleTime: 5 * 60_000,
  })
  const mine = useMemo(() => mineQuery.data?.items ?? [], [mineQuery.data])
  const ready = mineQuery.isSuccess && categoriesQuery.isSuccess
  const loadError = mineQuery.error ?? categoriesQuery.error

  const categories = useMemo(() => ['All', ...Array.from(new Set(STARTER_AGENTS.map((a) => a.draft.category)))], [])
  const shownAgents = STARTER_AGENTS.filter((a) => category === 'All' || a.draft.category === category)

  const refreshLists = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['library-my-agents'] }),
      queryClient.invalidateQueries({ queryKey: ['runnable-agents'] }),
      queryClient.invalidateQueries({ queryKey: ['workflows'] }),
    ])

  const addAgent = async (template: AgentTemplate) => {
    if (busy || !ready) return
    setBusy(template.id)
    setFailure(null)
    try {
      const { agentId } = await addStarterAgent(template, categoriesQuery.data.categories, mine)
      await refreshLists()
      navigate(`/app/run/${agentId}`)
    } catch (err) {
      setFailure({ id: template.id, text: describeApiError(err, `${template.draft.name} could not be added.`) })
      void refreshLists()
    } finally {
      setBusy(null)
    }
  }

  const customise = (template: AgentTemplate) => {
    const store = useAgentBuilderStore.getState()
    store.resetDraft()
    store.updateDraft(template.draft)
    navigate('/dev/agents/new')
  }

  const addTeam = async (template: TeamTemplate) => {
    if (busy || !ready) return
    setBusy(template.id)
    setFailure(null)
    try {
      const { workflowId } = await addStarterTeam(template, categoriesQuery.data.categories, mine)
      await refreshLists()
      navigate(`/dev/workflows/${workflowId}`, { state: { task: template.taskExample } })
    } catch (err) {
      setFailure({ id: template.id, text: describeApiError(err, `${template.name} could not be added.`) })
      void refreshLists()
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <PageHero
        art="team"
        title="Ready-made agents and teams"
        description="Pick one and it is copied into your account, private and free to run. Try it as it is, then change anything you like."
      >
        <Link to="/dev/agents/new" className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/20 px-4 text-sm font-semibold text-white hover:bg-white/10">
          Build one from scratch
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </PageHero>

      <div role="tablist" aria-label="What to browse" className="inline-flex rounded-2xl border border-line bg-white p-1 shadow-card">
        {(
          [
            { id: 'agents', label: 'Agents', count: STARTER_AGENTS.length },
            { id: 'teams', label: 'Agent teams', count: TEAM_TEMPLATES.length },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`library-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`library-panel-${t.id}`}
            onClick={() => setSearchParams(t.id === 'teams' ? { tab: 'teams' } : {}, { replace: true })}
            className={cn(
              'h-10 rounded-xl px-4 text-sm font-semibold cursor-pointer',
              tab === t.id ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink'
            )}
          >
            {t.label} <span className={cn('ml-1 tabular-nums', tab === t.id ? 'text-white/70' : 'text-ink-soft')}>{t.count}</span>
          </button>
        ))}
      </div>

      {loadError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {describeApiError(loadError, 'Your agents could not be loaded, so nothing can be added right now.')}
          <button
            type="button"
            onClick={() => {
              void mineQuery.refetch()
              void categoriesQuery.refetch()
            }}
            className="rounded-lg border border-danger/30 bg-white px-3 py-1.5 font-semibold cursor-pointer"
          >
            Try again
          </button>
        </div>
      )}

      {tab === 'agents' ? (
        <section id="library-panel-agents" role="tabpanel" aria-labelledby="library-tab-agents" className="space-y-4">
          <div role="group" aria-label="Filter by kind of work" className="flex flex-wrap gap-1.5">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={cn(
                  'h-9 rounded-full px-3.5 text-sm font-semibold cursor-pointer',
                  category === c ? 'bg-ink text-white' : 'border border-line bg-white text-ink-soft hover:text-ink'
                )}
              >
                {c}
              </button>
            ))}
          </div>

          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {shownAgents.map((template) => {
              const draft = template.draft
              const owned = ownedCopy(template, mine)
              const tools = draft.tools.filter((t) => t.enabled)
              const working = busy === template.id
              return (
                <li key={template.id} className={cn(`tone-${template.tone} tile-tone lift flex flex-col rounded-3xl p-5 shadow-card`)}>
                  <div className="flex items-start gap-3">
                    <AgentPortrait agent={draft} busy={working} className="h-24 w-24 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-brand text-lg font-bold leading-tight text-ink">{draft.name}</h3>
                      <p className="mt-1 flex flex-wrap gap-1.5">
                        <span className="tone-chip rounded-full px-2 py-0.5 text-xs font-semibold">{draft.category}</span>
                        {owned && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-live-soft px-2 py-0.5 text-xs font-semibold text-live">
                            <Check className="h-3 w-3" aria-hidden /> In your agents
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-ink-soft">{draft.shortDescription}</p>

                  <p className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
                    <Wrench className="h-3.5 w-3.5" aria-hidden />
                    {tools.length === 0
                      ? 'No tools: it works from what you give it'
                      : tools.map((t) => (
                          <span key={t.id} className="rounded-full border border-line bg-white px-2 py-0.5 font-medium text-ink">
                            {t.name}
                          </span>
                        ))}
                  </p>

                  {draft.starterPrompts[0] && (
                    <p className="mt-3 rounded-2xl bg-white/70 px-3 py-2 text-sm leading-snug text-ink">
                      <span className="tone-text font-semibold">Try: </span>
                      {draft.starterPrompts[0]}
                    </p>
                  )}

                  {failure?.id === template.id && (
                    <p role="alert" className="mt-3 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
                      {failure.text}
                    </p>
                  )}

                  <div className="mt-auto flex flex-wrap gap-2 pt-4">
                    <button
                      type="button"
                      onClick={() => void addAgent(template)}
                      disabled={!ready || busy !== null}
                      aria-label={owned ? `Run ${draft.name}` : `Use ${draft.name}`}
                      className="btn-gold inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 sm:px-4 cursor-pointer"
                    >
                      {working ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
                      {working ? 'Adding…' : owned ? 'Run it' : 'Use this agent'}
                    </button>
                    <button
                      type="button"
                      onClick={() => customise(template)}
                      disabled={busy !== null}
                      aria-label={`Customise ${draft.name} in the studio`}
                      className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink hover:border-ink disabled:opacity-60 sm:px-3.5 cursor-pointer"
                    >
                      <SlidersHorizontal className="h-4 w-4" aria-hidden />
                      Customise
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ) : (
        <section id="library-panel-teams" role="tabpanel" aria-labelledby="library-tab-teams">
          <ul className="grid gap-4 lg:grid-cols-2">
            {TEAM_TEMPLATES.map((template) => {
              const needed = agentsNeeded(template)
              const missing = needed.filter((a) => !ownedCopy(a, mine)).map((a) => a.draft.name)
              const working = busy === template.id
              return (
                <li key={template.id} className={cn(`tone-${template.tone} tile-tone lift flex flex-col rounded-3xl p-5 shadow-card`)}>
                  <h3 className="font-brand text-lg font-bold leading-tight text-ink">{template.name}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{template.summary}</p>

                  <ol aria-label={`Steps of ${template.name}`} className="mt-4 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center">
                    {template.steps.map((step, i) => {
                      const agent = needed.find((a) => a.id === step.agent)!
                      return (
                        <li key={i} className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
                          {i > 0 && (
                            <>
                              <ArrowDown className="ml-4 h-4 w-4 text-ink-soft sm:hidden" aria-hidden />
                              <ArrowRight className="hidden h-4 w-4 text-ink-soft sm:block" aria-hidden />
                            </>
                          )}
                          <span className="inline-flex items-center gap-2 rounded-2xl border border-line bg-white py-1.5 pl-1.5 pr-3 text-sm font-semibold text-ink shadow-card">
                            <AgentPortrait agent={agent.draft} className="h-14 w-14 shrink-0 rounded-xl" />
                            {agent.draft.name}
                          </span>
                        </li>
                      )
                    })}
                  </ol>

                  <p className="mt-4 rounded-2xl bg-white/70 px-3 py-2 text-sm leading-snug text-ink">
                    <span className="tone-text font-semibold">Try it with: </span>
                    {template.taskExample}
                  </p>

                  {failure?.id === template.id && (
                    <p role="alert" className="mt-3 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
                      {failure.text}
                    </p>
                  )}

                  <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-4">
                    <button
                      type="button"
                      onClick={() => void addTeam(template)}
                      disabled={!ready || busy !== null}
                      aria-label={`Use the team ${template.name}`}
                      className="btn-gold inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                    >
                      {working ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
                      {working ? 'Adding…' : 'Use this team'}
                    </button>
                    <p className="min-w-0 flex-1 text-sm text-ink-soft">
                      {!mineQuery.isSuccess
                        ? 'Checking which agents you already have…'
                        : missing.length === 0
                          ? 'Uses agents you already have.'
                          : `Adds ${listNames(missing)} to your agents.`}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
