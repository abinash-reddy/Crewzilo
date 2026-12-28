import { PageHero } from '@/components/ui/PageHero'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { Activity, ArrowRight, ArrowUpRight, Bot, Check, Coins, Play, Plus, RefreshCw, Rocket, Users, type LucideIcon } from 'lucide-react'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import { ArtImage } from '@/components/illustrations/ArtImage'
import type { ArtName } from '@/components/illustrations/art'
import { agentsApi, type ManagedAgent } from '@/features/agents/api/agentsApi'
import { useAuthStore } from '@/features/auth/store/useAuthStore'
import { ExecutionStatusBadge } from '@/features/executions/components/ExecutionDetailView'
import {
  describeExecutionError,
  executionsApi,
  formatDuration,
  type Execution,
  type ExecutionStatus,
  type ExecutionSummary,
} from '@/features/executions/api/executionsApi'
import { walletApi, type WalletBalance } from '@/features/wallet/api/walletApi'
import { workflowsApi } from '@/features/workflows/api/workflowsApi'
import { getAgentAccent } from '@/lib/agentColors'
import { pageTitle } from '@/config/brand'
import { cn } from '@/lib/utils'

interface OverviewData {
  agents: ManagedAgent[]
  agentTotal: number
  publishedTotal: number
  runs: Execution[]
  summary: ExecutionSummary
  /** Null when that part could not be loaded: the tile then says so instead of showing a number. */
  teamTotal: number | null
  balance: WalletBalance | null
}

type LoadState = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; data: OverviewData }

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
function formatWhen(iso: string): string {
  const ms = Date.parse(iso)
  return Number.isNaN(ms) ? '—' : DATE_FORMAT.format(ms)
}

const AGENT_STATUS: Record<ManagedAgent['status'], string> = {
  draft: 'bg-mist text-ink-soft',
  published: 'bg-mint text-forge-deep',
  unpublished: 'bg-wait-soft text-wait',
  archived: 'bg-mist text-ink-soft',
}

async function loadOverview(): Promise<OverviewData> {
  const [agents, published, runs, summary, teams, wallet] = await Promise.all([
    agentsApi.list({ scope: 'mine', limit: 5, sortBy: 'updatedAt', sortOrder: 'desc' }),
    agentsApi.list({ scope: 'mine', status: 'published', limit: 1 }),
    executionsApi.list({ limit: 5 }),
    executionsApi.summary(),
    workflowsApi.list().then((r) => r.workflows.length, () => null),
    walletApi.getBalance().then((r) => r.balance, () => null),
  ])
  return {
    teamTotal: teams,
    balance: wallet,
    agents: agents.items,
    agentTotal: agents.meta.total,
    publishedTotal: published.meta.total,
    runs: runs.items,
    summary,
  }
}

function useOverview() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    loadOverview().then(
      (data) => !cancelled && setState({ kind: 'ready', data }),
      (err: unknown) =>
        !cancelled && setState({ kind: 'error', message: describeExecutionError(err, 'Could not load your overview.') })
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  const reload = useCallback(() => {
    setState({ kind: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  return { state, reload }
}

function Metric({ label, value, note, tone, icon: Icon, to }: { label: string; value: string; note?: string; tone: string; icon: LucideIcon; to: string }) {
  return (
    <Link to={to} className={cn('tile-tone lift min-w-0 rounded-2xl p-5 shadow-card', tone)}>
      <div className="flex items-center justify-between gap-3">
        <p className="tone-text text-sm font-semibold">{label}</p>
        <span className="tone-solid flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      </div>
      <p className="mt-2 font-brand text-[2rem] font-extrabold leading-none text-ink tabular-nums">{value}</p>
      <p className="mt-2 min-h-4 text-xs text-ink-soft">{note}</p>
    </Link>
  )
}

const RESULT_PARTS: { status: ExecutionStatus; label: string; color: string }[] = [
  { status: 'completed', label: 'Completed', color: '#0F9D8A' },
  { status: 'failed', label: 'Failed', color: '#E5484D' },
  { status: 'timed_out', label: 'Timed out', color: '#D99A06' },
  { status: 'cancelled', label: 'Cancelled', color: '#8D94A4' },
  { status: 'running', label: 'Running', color: '#0E8FC4' },
  { status: 'queued', label: 'Queued', color: '#8E4EC6' },
  { status: 'pending', label: 'Pending', color: '#C3C8D3' },
]

/** How the runs ended, as one bar split by result. Real counts from the server. */
function RunResults({ summary }: { summary: ExecutionSummary }) {
  const parts = RESULT_PARTS.map((p) => ({ ...p, count: summary.byStatus[p.status] ?? 0 })).filter((p) => p.count > 0)
  const total = parts.reduce((n, p) => n + p.count, 0)
  if (total === 0) return null
  return (
    <section aria-labelledby="run-results-title" className="rounded-2xl border border-line bg-white p-5 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <h2 id="run-results-title" className="font-brand text-lg font-bold text-ink">
          How your runs ended
        </h2>
        <span className="text-sm text-ink-soft tabular-nums">{total} runs</span>
      </div>
      <div className="mt-4 flex h-4 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={parts.map((p) => `${p.label}: ${p.count}`).join(', ')}>
        {parts.map((p) => (
          <div key={p.status} style={{ width: `${(p.count / total) * 100}%`, background: p.color }} className="min-w-1.5 first:rounded-l-full last:rounded-r-full" />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        {parts.map((p) => (
          <li key={p.status} className="flex items-center gap-2 text-ink-soft">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} aria-hidden />
            {p.label} <strong className="tabular-nums text-ink">{p.count}</strong>
          </li>
        ))}
      </ul>
    </section>
  )
}

function PictureLink({ to, art, tone, title, text }: { to: string; art: ArtName; tone: string; title: string; text: string }) {
  return (
    <Link to={to} className={cn('tile-tone lift group flex items-center gap-4 rounded-3xl p-4 pr-5 shadow-card', tone)}>
      <ArtImage name={art} className="h-24 w-24 shrink-0 object-contain transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105" />
      <span className="min-w-0 flex-1">
        <span className="block font-brand text-lg font-bold leading-tight text-ink">{title}</span>
        <span className="mt-1 block text-sm leading-snug text-ink-soft">{text}</span>
      </span>
      <ArrowRight className="tone-text h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden />
    </Link>
  )
}

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-white shadow-card">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <h2 className="font-brand text-lg font-bold text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function PanelLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-sm font-medium text-forge hover:text-forge-deep">
      {children} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
    </Link>
  )
}

function Checklist({ data }: { data: OverviewData }) {
  const steps = [
    { done: data.agentTotal > 0, label: 'Create your first agent', to: '/dev/agents/new', cta: 'Create agent' },
    { done: data.publishedTotal > 0, label: 'Publish a version', to: '/dev/versions', cta: 'Open versions' },
    { done: data.summary.total > 0, label: 'Run it in the playground', to: '/app/run', cta: 'Open playground' },
    ...(data.teamTotal === null
      ? []
      : [{ done: data.teamTotal > 0, label: 'Chain agents into a team', to: '/dev/workflows', cta: 'Build a team' }]),
  ]
  const doneCount = steps.filter((s) => s.done).length
  if (doneCount === steps.length) return null

  return (
    <section className="tile-tone tone-teal rounded-2xl p-5 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-brand text-lg font-bold text-ink">Get set up</h2>
        <span className="text-sm text-ink-soft tabular-nums">
          {doneCount} of {steps.length} done
        </span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white" aria-hidden>
        <div className="tone-solid h-full rounded-full transition-[width] duration-500" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>
      <ol className="mt-4 space-y-2">
        {steps.map((step) => (
          <li key={step.label} className="flex items-center gap-3 rounded-xl px-1 py-1.5">
            <span
              className={cn(
                'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border',
                step.done ? 'tone-solid border-transparent' : 'border-line bg-white'
              )}
              aria-hidden
            >
              {step.done && <Check className="h-3.5 w-3.5" />}
            </span>
            <span className={cn('flex-1 text-sm', step.done ? 'text-ink-soft line-through' : 'font-medium text-ink')}>
              {step.label}
              <span className="sr-only">{step.done ? ' (done)' : ' (to do)'}</span>
            </span>
            {!step.done && (
              <Link to={step.to} className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-ink shadow-card hover:bg-ink hover:text-white">
                {step.cta}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

function Skeleton({ className }: { className: string }) {
  return <div className={cn('skeleton rounded-lg', className)} />
}

export function OverviewPage() {
  const user = useAuthStore((s) => s.user)
  const { state, reload } = useOverview()
  const reduceMotion = useReducedMotion()
  const firstName = (user?.fullName || user?.username || '').split(/\s+/)[0]

  useEffect(() => {
    document.title = pageTitle('Overview')
  }, [])

  const rise = (i: number) =>
    reduceMotion
      ? {}
      : { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.05 * i, duration: 0.35, ease: [0.2, 0.7, 0.2, 1] as const } }

  return (
    <div className="space-y-6">
      <PageHero
        art="studio"
        title={firstName ? `Welcome back, ${firstName}` : 'Welcome back'}
        description="Build agents, publish them and see how they are doing."
      >
        <Link to="/dev/agents/new" className="btn-gold h-10 px-5 text-sm">
          <Plus className="h-4 w-4" aria-hidden /> New agent
        </Link>
        <Link
          to="/app/run"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-white/20 px-5 text-sm font-semibold text-white hover:border-white/60 hover:bg-white/[0.06]"
        >
          <Play className="h-4 w-4" aria-hidden /> Open playground
        </Link>
      </PageHero>

      {state.kind === 'loading' && (
        <div className="space-y-6" aria-busy="true" aria-label="Loading overview">
          <Skeleton className="h-28 w-full rounded-2xl" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-72 rounded-2xl" />
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        </div>
      )}

      {state.kind === 'error' && (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-rose-700">{state.message}</p>
          <button
            type="button"
            onClick={reload}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 text-sm font-medium text-rose-700 hover:bg-rose-100"
          >
            <RefreshCw className="h-4 w-4" aria-hidden /> Try again
          </button>
        </div>
      )}

      {state.kind === 'ready' && (
        <>
          <motion.div {...rise(1)} className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
            <Metric tone="tone-sky" icon={Bot} to="/dev/agents" label="Your agents" value={String(state.data.agentTotal)} note="Drafts and published" />
            <Metric tone="tone-teal" icon={Rocket} to="/dev/agents" label="Published" value={String(state.data.publishedTotal)} note="Listed in the marketplace" />
            <Metric
              tone="tone-plum"
              icon={Users}
              to="/dev/workflows"
              label="Agent teams"
              value={state.data.teamTotal === null ? '—' : String(state.data.teamTotal)}
              note={state.data.teamTotal === null ? 'Could not be loaded' : 'Chains of agents'}
            />
            <Metric
              tone="tone-coral"
              icon={Activity}
              to="/app/runs"
              label="Runs"
              value={String(state.data.summary.total)}
              note={`${state.data.summary.scope === 'own' ? 'Started by you' : 'In your workspace'} · avg ${formatDuration(state.data.summary.averageDurationMs)}`}
            />
            <Metric
              tone="tone-gold"
              icon={Coins}
              to="/dev/earnings"
              label="Earnings"
              value={state.data.balance ? `₹${(state.data.balance.devPayableInrPaise / 100).toFixed(2)}` : '—'}
              note={
                state.data.balance
                  ? `and ${(state.data.balance.devPayableAdaLovelace / 1_000_000).toFixed(2)} ADA · from paid runs, not paid out yet`
                  : 'Could not be loaded'
              }
            />
          </motion.div>

          <motion.div {...rise(2)}>
            <RunResults summary={state.data.summary} />
          </motion.div>

          <motion.div {...rise(2)}>
            <Checklist data={state.data} />
          </motion.div>

          <motion.div {...rise(3)} className="grid gap-6 lg:grid-cols-2">
            <Panel title="Recent agents" action={<PanelLink to="/dev/agents">All agents</PanelLink>}>
              {state.data.agents.length === 0 ? (
                <div className="flex flex-col items-center px-6 py-8 text-center">
                  <ArtImage name="studio" className="h-32 w-auto" />
                  <p className="mt-3 font-medium text-ink">No agents yet</p>
                  <p className="mt-1 max-w-xs text-sm text-ink-soft">Describe what the agent should do and which tools it may use.</p>
                  <Link to="/dev/agents/new" className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-forge-deep">
                    <Plus className="h-4 w-4" aria-hidden /> Create an agent
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {state.data.agents.map((agent) => (
                    <li key={agent.id}>
                      <Link
                        to={`/dev/agents/${agent.id}`}
                        className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-mist/60"
                      >
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                          style={{ background: getAgentAccent(agent.slug || agent.name).soft }}
                        >
                          <AgentPortrait agent={agent} bare className="h-10 w-10" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-ink">{agent.name}</span>
                          <span className="block truncate text-xs text-ink-soft">
                            {agent.currentVersion?.versionNumber ? `v${agent.currentVersion.versionNumber}` : 'No published version'} · updated {formatWhen(agent.updatedAt)}
                          </span>
                        </span>
                        <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium capitalize', AGENT_STATUS[agent.status])}>
                          {agent.status}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Recent runs" action={<PanelLink to="/app/runs">Runs &amp; logs</PanelLink>}>
              {state.data.runs.length === 0 ? (
                <div className="flex flex-col items-center px-6 py-8 text-center">
                  <ArtImage name="run" className="h-32 w-auto" />
                  <p className="mt-3 font-medium text-ink">No runs yet</p>
                  <p className="mt-1 max-w-xs text-sm text-ink-soft">Runs appear here with their status and duration as soon as you start one.</p>
                  <Link to="/app/run" className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-forge-deep">
                    <Play className="h-4 w-4" aria-hidden /> Start a run
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {state.data.runs.map((run) => (
                    <li key={run.id}>
                      <Link to={`/app/runs/${run.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-mist/60">
                        <AgentPortrait agent={run.agent} className="h-11 w-11 shrink-0 rounded-xl" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-ink">{run.agent.name ?? 'Agent'}</span>
                          <span className="block truncate text-xs text-ink-soft">
                            {formatWhen(run.createdAt)} · {formatDuration(run.durationMs)}
                          </span>
                        </span>
                        <ExecutionStatusBadge status={run.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </motion.div>

          <motion.div {...rise(4)} className="grid gap-4 lg:grid-cols-3">
            <PictureLink to="/dev/workflows" art="workflow" tone="tone-plum" title="Build an agent team" text="Chain your agents and the marketplace’s, step by step." />
            <PictureLink to="/marketplace" art="chain" tone="tone-sky" title="Browse the marketplace" text="Find published agents to run alongside your own." />
            <PictureLink to="/dev/earnings" art="wallet" tone="tone-gold" title="See your earnings" text="What paid runs of your agents have brought in." />
          </motion.div>
        </>
      )}
    </div>
  )
}
