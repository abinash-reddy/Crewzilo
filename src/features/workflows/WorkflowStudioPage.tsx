import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleAlert, Coins, Loader2, Play, Plus, Save, Trash2 } from 'lucide-react'
import { DeveloperLayout } from '@/components/developer/DeveloperLayout'
import { PageHero } from '@/components/ui/PageHero'
import { StudioModeSwitch } from '@/features/agent-builder/components/StudioModeSwitch'
import { AgentConfirmationModal } from '@/features/agents/components/AgentConfirmationModal'
import { describeApiError, isLiveAgentId, type ManagedAgent } from '@/features/agents/api/agentsApi'
import { formatDuration } from '@/features/executions/api/executionsApi'
import { usePolling } from '@/features/executions/hooks/usePolling'
import { loadRunnableAgents } from '@/features/executions/utils/runnableAgents'
import { walletApi } from '@/features/wallet/api/walletApi'
import { workflowsApi, type ApiWorkflowRun, type ApiWorkflowStep } from '@/features/workflows/api/workflowsApi'
import { AgentLibrary } from '@/features/workflows/components/AgentLibrary'
import { FlowLane, type StepRunState, type StepRunView } from '@/features/workflows/components/FlowLane'
import {
  EMPTY_FLOW,
  FINISH_KEY,
  START_KEY,
  estimateCost,
  flowProblems,
  fromGraph,
  newAgentStep,
  stepText,
  toGraph,
  type TeamFlow,
} from '@/features/workflows/teamFlow'
import { pageTitle } from '@/config/brand'
import { cn } from '@/lib/utils'

type Panel = 'flow' | 'agents' | 'run'

interface LiveRun {
  workflowId: string
  run: ApiWorkflowRun
  steps: ApiWorkflowStep[]
  /** Step keys in running order, as they were when the run started. */
  order: string[]
}

const rupees = (paise: number) => `₹${(paise / 100).toFixed(2)}`
const isActive = (run: ApiWorkflowRun) => run.status === 'running' || run.status === 'queued'
const snapshotOf = (name: string, flow: TeamFlow) => JSON.stringify({ name: name.trim(), graph: toGraph(flow) })

const RUN_LABEL: Record<ApiWorkflowRun['status'], string> = {
  queued: 'Starting',
  running: 'Working',
  completed: 'Finished',
  failed: 'Stopped on an error',
  cancelled: 'Cancelled',
}

/**
 * The agent team builder. A team is a real server workflow: saving stores it,
 * running it starts a real run for every agent step (same queue, engine and
 * payment rules as a run started by hand), and the steps report back as they
 * finish. Nothing on this screen is simulated.
 */
export function WorkflowStudioPage() {
  const { id: routeId } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [workflowId, setWorkflowId] = useState<string | null>(isLiveAgentId(routeId) ? routeId : null)
  const [name, setName] = useState('')
  const [flow, setFlow] = useState<TeamFlow>(EMPTY_FLOW)
  const [straight, setStraight] = useState(true)
  const [saved, setSaved] = useState<string | null>(null)
  // A ready-made team opens with an example task filled in.
  const [task, setTask] = useState(() => {
    const given = (location.state as { task?: unknown } | null)?.task
    return typeof given === 'string' ? given.slice(0, 4000) : ''
  })
  const [consent, setConsent] = useState(false)
  const [panel, setPanel] = useState<Panel>('flow')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(isLiveAgentId(routeId))
  const [busy, setBusy] = useState<'save' | 'run' | 'delete' | null>(null)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [live, setLive] = useState<LiveRun | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [prefilledFor, setPrefilledFor] = useState<string | null>(null)

  useEffect(() => {
    document.title = pageTitle('Agent team')
  }, [])

  const agentsQuery = useQuery({ queryKey: ['runnable-agents'], queryFn: () => loadRunnableAgents(), staleTime: 30_000 })
  const teamsQuery = useQuery({ queryKey: ['workflows'], queryFn: () => workflowsApi.list() })
  const options = useQuery({ queryKey: ['wallet-topup-options'], queryFn: walletApi.getTopUpOptions, staleTime: 60_000 })
  const balance = useQuery({ queryKey: ['wallet-live-balance'], queryFn: () => walletApi.getBalance(), retry: false })

  const agents = useMemo(() => agentsQuery.data ?? [], [agentsQuery.data])
  const agentsById = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents])

  // Open a saved team named in the address.
  useEffect(() => {
    if (!isLiveAgentId(routeId)) return
    let alive = true
    workflowsApi
      .get(routeId)
      .then((res) => {
        if (!alive) return
        const read = fromGraph(res.graph)
        setWorkflowId(res.workflow.id)
        setName(res.workflow.name)
        setFlow(read.flow)
        setStraight(read.straight)
        setSaved(snapshotOf(res.workflow.name, read.flow))
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (!alive) return
        setLoadError(describeApiError(err, 'This team could not be opened.'))
        setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [routeId])

  // "Build a team with this agent" links arrive as ?agent=<id>: once the agent
  // list is in, that agent becomes the first step of the new team.
  const wantedAgent = searchParams.get('agent')
  const firstAgent = !routeId && isLiveAgentId(wantedAgent) ? agentsById.get(wantedAgent) : undefined
  if (firstAgent && prefilledFor !== firstAgent.id) {
    setPrefilledFor(firstAgent.id)
    if (flow.steps.length === 0) setFlow({ ...flow, steps: [newAgentStep(firstAgent)] })
  }

  const active = live !== null && isActive(live.run)
  const liveWorkflowId = live?.workflowId
  const liveRunId = live?.run.id
  const tick = useCallback(async () => {
    if (!liveWorkflowId || !liveRunId) return false
    const next = await workflowsApi.getRun(liveWorkflowId, liveRunId)
    setLive((cur) => (cur && cur.run.id === next.run.id ? { ...cur, run: next.run, steps: next.steps } : cur))
    if (isActive(next.run)) return true
    // Paid steps moved credits; the wallet and the saved list are now out of date.
    void queryClient.invalidateQueries({ queryKey: ['wallet-live-balance'] })
    void queryClient.invalidateQueries({ queryKey: ['wallet-live-transactions'] })
    return false
  }, [liveWorkflowId, liveRunId, queryClient])
  usePolling(tick, active, { base: 800, max: 2500 })

  const views = useMemo(() => {
    const map = new Map<string, StepRunView>()
    if (!live) return map
    const rows = new Map(live.steps.map((s) => [s.node_key, s]))
    let working = false
    for (const key of live.order) {
      const row = rows.get(key)
      if (row) {
        const out = row.output_summary ?? {}
        map.set(key, {
          state: (row.status === 'queued' ? 'waiting' : row.status) as StepRunState,
          text: stepText(out),
          error: row.error_message,
          durationMs: row.duration_ms,
          costPaise: Number(row.cost_paise) || 0,
          executionId: typeof out.executionId === 'string' ? out.executionId : null,
        })
      } else if (isActive(live.run)) {
        map.set(key, { state: working ? 'waiting' : 'running', text: '', error: null, durationMs: null, costPaise: 0, executionId: null })
        working = true
      }
    }
    return map
  }, [live])

  const finalText = live?.run.status === 'completed' ? (views.get(FINISH_KEY)?.text ?? '') : ''
  const problems = useMemo(
    () => flowProblems(flow, agentsQuery.data ? new Set(agentsQuery.data.map((a) => a.id)) : undefined),
    [flow, agentsQuery.data]
  )
  const rate = options.data?.adaInrRate ?? null
  const cost = useMemo(() => (rate === null ? null : estimateCost(flow, agentsById, rate)), [flow, agentsById, rate])
  const paidSteps = useMemo(() => estimateCost(flow, agentsById, 0).paidSteps, [flow, agentsById])
  const credits = balance.data?.balance.creditsInrPaise ?? null
  const short = cost !== null && credits !== null && cost.paise > credits
  const dirty = saved === null ? flow.steps.length > 0 || name.trim() !== '' : saved !== snapshotOf(name, flow)
  const done = live ? live.order.filter((k) => views.get(k)?.state === 'completed').length : 0

  const addAgent = (agent: ManagedAgent) => {
    if (active) return
    setFlow((f) => ({ ...f, steps: [...f.steps, newAgentStep(agent)] }))
    setPanel('flow')
    setNotice(null)
  }

  /** Stores the team on the server and returns its id. */
  const persist = async (): Promise<string> => {
    const title = name.trim() || flow.steps.map((s) => s.label).join(' → ').slice(0, 150) || 'Untitled team'
    const graph = toGraph(flow)
    let id = workflowId
    if (id) {
      await workflowsApi.update(id, { name: title, graph })
    } else {
      id = (await workflowsApi.create({ name: title, graph })).workflow.id
      setWorkflowId(id)
      // Only the address changes: a real navigation would rebuild the page mid-run.
      window.history.replaceState(window.history.state, '', `/dev/workflows/${id}`)
    }
    setName(title)
    setSaved(snapshotOf(title, flow))
    void queryClient.invalidateQueries({ queryKey: ['workflows'] })
    return id
  }

  const onSave = async () => {
    if (busy || active) return
    if (problems.length > 0) return setNotice({ kind: 'error', text: problems[0] })
    setBusy('save')
    setNotice(null)
    try {
      await persist()
      setNotice({ kind: 'ok', text: 'Team saved.' })
    } catch (err) {
      setNotice({ kind: 'error', text: describeApiError(err, 'The team could not be saved.') })
    } finally {
      setBusy(null)
    }
  }

  const onRun = async () => {
    if (busy || active) return
    if (problems.length > 0) return setNotice({ kind: 'error', text: problems[0] })
    const message = task.trim()
    if (!message) {
      setPanel('flow')
      document.getElementById('team-task')?.focus()
      return setNotice({ kind: 'error', text: 'Write the task the team should work on.' })
    }
    if (paidSteps > 0 && !consent) return setNotice({ kind: 'error', text: 'Allow the run to use your credits first: it has paid steps.' })
    setBusy('run')
    setNotice(null)
    try {
      const id = await persist()
      const started = await workflowsApi.run(
        id,
        { message },
        { idempotencyKey: crypto.randomUUID(), payWithCredits: paidSteps > 0 && consent, background: true }
      )
      setLive({ workflowId: id, run: started.run, steps: started.steps, order: [START_KEY, ...flow.steps.map((s) => s.key), FINISH_KEY] })
      setPanel('flow')
    } catch (err) {
      setNotice({ kind: 'error', text: describeApiError(err, 'The run could not be started.') })
    } finally {
      setBusy(null)
    }
  }

  const startNew = () => {
    setWorkflowId(null)
    setName('')
    setFlow(EMPTY_FLOW)
    setStraight(true)
    setSaved(null)
    setLive(null)
    setNotice(null)
    setLoadError(null)
    setConsent(false)
    if (location.pathname === '/dev/workflows') window.history.replaceState(window.history.state, '', '/dev/workflows')
    else navigate('/dev/workflows')
  }

  const onDelete = async () => {
    if (!workflowId || busy) return
    setBusy('delete')
    try {
      await workflowsApi.remove(workflowId)
      void queryClient.invalidateQueries({ queryKey: ['workflows'] })
      setConfirmDelete(false)
      startNew()
    } catch (err) {
      setConfirmDelete(false)
      setNotice({ kind: 'error', text: describeApiError(err, 'The team could not be deleted.') })
    } finally {
      setBusy(null)
    }
  }

  const teams = teamsQuery.data?.workflows ?? []

  return (
    <DeveloperLayout>
      <PageHero
        art="workflow"
        title={workflowId ? 'Edit agent team' : 'Build an agent team'}
        description="Line up agents you already have. Each one hands its result to the next, and every step is a real run you can open."
      >
        <button
          type="button"
          onClick={() => void onSave()}
          disabled={busy !== null || active || loading}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-ink hover:bg-white/90 disabled:opacity-50 cursor-pointer"
        >
          {busy === 'save' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
          {workflowId ? (dirty ? 'Save changes' : 'Saved') : 'Save team'}
        </button>
        <button
          type="button"
          onClick={startNew}
          disabled={busy !== null || active}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-white/20 px-5 text-sm font-semibold text-white hover:border-white/60 hover:bg-white/[0.06] disabled:opacity-50 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden /> New team
        </button>
      </PageHero>

      <StudioModeSwitch mode="team" />

      {loadError ? (
        <div role="alert" className="rounded-3xl border border-danger/30 bg-danger-soft p-6 text-sm text-danger">
          <p className="font-semibold">{loadError}</p>
          <button type="button" onClick={startNew} className="mt-3 font-semibold underline cursor-pointer">
            Start a new team instead
          </button>
        </div>
      ) : loading ? (
        <p className="flex items-center gap-2 rounded-3xl border border-line bg-white p-6 text-sm text-ink-soft">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Opening the team…
        </p>
      ) : (
        <>
          <div role="tablist" aria-label="Builder panels" className="grid grid-cols-3 gap-1 rounded-2xl bg-mist p-1 xl:hidden">
            {(
              [
                { id: 'flow', label: `Flow (${flow.steps.length})` },
                { id: 'agents', label: 'Agents' },
                { id: 'run', label: 'Run' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={panel === t.id}
                onClick={() => setPanel(t.id)}
                className={cn(
                  'h-10 rounded-xl text-sm font-semibold cursor-pointer',
                  panel === t.id ? 'bg-white text-ink shadow-card' : 'text-ink-soft'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-start">
            <div className={cn('xl:col-span-4 xl:block', panel === 'agents' ? 'block' : 'hidden')}>
              <AgentLibrary
                agents={agentsQuery.data}
                loading={agentsQuery.isLoading}
                error={agentsQuery.isError ? describeApiError(agentsQuery.error, 'The agents could not be loaded.') : null}
                onAdd={addAgent}
              />
            </div>

            <div className={cn('min-w-0 xl:col-span-5 xl:block', panel === 'flow' ? 'block' : 'hidden')}>
              <label className="mb-4 block text-sm font-semibold text-ink">
                Team name
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={150}
                  placeholder="e.g. Review to reply"
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-white px-3 font-brand text-base font-bold text-ink outline-none focus:border-ink placeholder:font-body placeholder:text-sm placeholder:font-normal placeholder:text-slate-400"
                />
              </label>
              <FlowLane
                flow={flow}
                agents={agents}
                task={task}
                locked={active || busy === 'run'}
                views={views}
                finalText={finalText}
                straight={straight}
                onTask={setTask}
                onChange={setFlow}
                onWantAgent={() => setPanel('agents')}
              />
            </div>

            <div className={cn('space-y-5 xl:col-span-3 xl:block', panel === 'run' ? 'block' : 'hidden')}>
              <section aria-labelledby="team-run-title" className="rounded-3xl border border-line bg-white p-4 shadow-card sm:p-5">
                <h2 id="team-run-title" className="font-brand text-lg font-bold text-ink">
                  Run the team
                </h2>

                {problems.length > 0 ? (
                  <ul className="mt-3 space-y-1.5 text-sm text-ink-soft">
                    {problems.map((p) => (
                      <li key={p} className="flex items-start gap-2">
                        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-wait" aria-hidden /> {p}
                      </li>
                    ))}
                  </ul>
                ) : paidSteps === 0 ? (
                  <p className="mt-3 rounded-2xl bg-live-soft px-3 py-2.5 text-sm text-live">No step in this team charges you.</p>
                ) : (
                  <div className="mt-3 space-y-3">
                    <div className="rounded-2xl bg-gold-soft p-3">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-gold-deep">
                        <Coins className="h-4 w-4" aria-hidden /> {paidSteps} paid {paidSteps === 1 ? 'step' : 'steps'}
                      </p>
                      <p className="mt-1 font-brand text-2xl font-extrabold tabular-nums text-ink">
                        {cost ? `up to ${rupees(cost.paise)}` : 'Price unavailable'}
                      </p>
                      {cost && (
                        <p className="mt-0.5 text-xs text-ink-soft">
                          {cost.ada} ADA at ₹{rate} per ADA, a fixed test rate. Each step is charged only if it finishes.
                        </p>
                      )}
                    </div>
                    <p className="text-sm text-ink-soft">
                      Your credits:{' '}
                      <strong className="tabular-nums text-ink">{credits === null ? (balance.isError ? 'unavailable' : '…') : rupees(credits)}</strong>
                    </p>
                    {short && (
                      <p className="rounded-2xl bg-wait-soft px-3 py-2.5 text-sm text-wait">
                        That is less than this run can cost.{' '}
                        <Link to="/app/wallet" className="font-semibold underline">
                          Add credits
                        </Link>
                      </p>
                    )}
                    <label className="flex cursor-pointer items-start gap-2.5 text-sm text-ink">
                      <input
                        type="checkbox"
                        checked={consent}
                        disabled={active}
                        onChange={(e) => setConsent(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--gold-deep)]"
                      />
                      Pay for the paid steps from my credits
                    </label>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void onRun()}
                  disabled={busy !== null || active || problems.length > 0}
                  className="btn-gold mt-4 inline-flex h-11 w-full items-center justify-center gap-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  {busy === 'run' || active ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
                  {active ? 'Team is working…' : dirty || !workflowId ? 'Save and run' : 'Run team'}
                </button>

                {notice && (
                  <p
                    role={notice.kind === 'error' ? 'alert' : 'status'}
                    className={cn(
                      'mt-3 rounded-2xl px-3 py-2.5 text-sm',
                      notice.kind === 'error' ? 'bg-danger-soft text-danger' : 'bg-live-soft text-live'
                    )}
                  >
                    {notice.text}
                  </p>
                )}

                {live && (
                  <div className="mt-4 border-t border-line pt-4" aria-live="polite">
                    <p className="text-xs font-semibold text-ink-soft">Latest run</p>
                    <p
                      className={cn(
                        'mt-1 font-brand text-lg font-bold',
                        live.run.status === 'completed' ? 'text-live' : live.run.status === 'failed' ? 'text-danger' : 'text-ink'
                      )}
                    >
                      {RUN_LABEL[live.run.status]}
                    </p>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-mist">
                      <div
                        className={cn('h-full rounded-full transition-[width] duration-500', live.run.status === 'failed' ? 'bg-danger' : 'bg-live')}
                        style={{ width: `${Math.round((done / live.order.length) * 100)}%` }}
                      />
                    </div>
                    <dl className="mt-3 space-y-1 text-sm">
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-soft">Steps finished</dt>
                        <dd className="font-semibold tabular-nums text-ink">
                          {done} of {live.order.length}
                        </dd>
                      </div>
                      {live.run.duration_ms !== null && (
                        <div className="flex justify-between gap-3">
                          <dt className="text-ink-soft">Time</dt>
                          <dd className="font-semibold tabular-nums text-ink">{formatDuration(live.run.duration_ms)}</dd>
                        </div>
                      )}
                      {!isActive(live.run) && (
                        <div className="flex justify-between gap-3">
                          <dt className="text-ink-soft">Charged to credits</dt>
                          <dd className="font-semibold tabular-nums text-ink">{rupees(Number(live.run.total_cost_paise) || 0)}</dd>
                        </div>
                      )}
                    </dl>
                    {live.run.error_message && (
                      <p role="alert" className="mt-3 rounded-2xl bg-danger-soft px-3 py-2.5 text-sm text-danger">
                        {live.run.error_message}
                      </p>
                    )}
                  </div>
                )}
              </section>

              <section aria-labelledby="saved-teams-title" className="rounded-3xl border border-line bg-white p-4 shadow-card sm:p-5">
                <h2 id="saved-teams-title" className="font-brand text-lg font-bold text-ink">
                  Your teams
                </h2>
                {teamsQuery.isLoading ? (
                  <p className="mt-3 text-sm text-ink-soft">Loading…</p>
                ) : teamsQuery.isError ? (
                  <p role="alert" className="mt-3 text-sm text-danger">
                    Your saved teams could not be loaded.
                  </p>
                ) : teams.length === 0 ? (
                  <p className="mt-3 text-sm text-ink-soft">Teams you save appear here.</p>
                ) : (
                  <ul className="mt-3 space-y-1.5">
                    {teams.map((t) => (
                      <li key={t.id}>
                        {t.id === workflowId ? (
                          <span className="flex items-center justify-between gap-2 rounded-xl bg-ink px-3 py-2 text-sm font-semibold text-white">
                            <span className="truncate">{t.name}</span>
                            <span className="shrink-0 text-xs font-medium text-white/70">open</span>
                          </span>
                        ) : (
                          <Link
                            to={`/dev/workflows/${t.id}`}
                            className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-sm font-semibold text-ink hover:border-ink"
                          >
                            <span className="truncate">{t.name}</span>
                            <span className="shrink-0 text-xs font-medium text-ink-soft">
                              {new Date(t.updated_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                            </span>
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {workflowId && (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    disabled={busy !== null || active}
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-danger disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden /> Delete this team
                  </button>
                )}
              </section>
            </div>
          </div>
        </>
      )}

      <AgentConfirmationModal
        open={confirmDelete}
        title="Delete this team?"
        description="The team and its run history are removed. The agents in it are not touched."
        confirmLabel="Delete team"
        destructive
        busy={busy === 'delete'}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void onDelete()}
      />
    </DeveloperLayout>
  )
}
