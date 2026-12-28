import { useEffect, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Activity, AlertTriangle, ArrowRight, CircleCheck, Coins, Heart, Play, RefreshCw, Sparkles, Timer, type LucideIcon } from 'lucide-react'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import { ArtImage } from '@/components/illustrations/ArtImage'
import type { ArtName } from '@/components/illustrations/art'
import { PageHero } from '@/components/ui/PageHero'
import { pageTitle } from '@/config/brand'
import { useAuthStore } from '@/features/auth/store/useAuthStore'
import { agentsApi, marketplaceApi } from '@/features/agents/api/agentsApi'
import { executionsApi, formatDuration } from '@/features/executions/api/executionsApi'
import { ExecutionStatusBadge } from '@/features/executions/components/ExecutionDetailView'
import { AgentStage } from '@/features/overview/AgentStage'
import { RunActivityChart } from '@/features/overview/RunActivityChart'
import { runActivity, successRate } from '@/features/overview/runActivity'
import { useSystemStatus } from '@/features/system/useSystemStatus'
import { walletApi } from '@/features/wallet/api/walletApi'
import { timeAgo } from '@/lib/timeAgo'

function Card({ title, action, children, className = '' }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-line bg-white p-5 shadow-card sm:p-6 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-brand text-lg font-bold text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function CardLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="group inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
      {children}
      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  )
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
      <span className="min-w-0 flex-1">{message}</span>
      <button type="button" onClick={onRetry} className="inline-flex items-center gap-1.5 font-semibold">
        <RefreshCw className="h-4 w-4" aria-hidden /> Try again
      </button>
    </div>
  )
}

function Loading({ rows }: { rows: number }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-xl bg-mist" />
      ))}
    </div>
  )
}

function Stat({ label, value, note, to, tone, icon: Icon }: { label: string; value: string; note: string; to: string; tone: string; icon: LucideIcon }) {
  return (
    <Link to={to} className={`tile-tone lift rounded-2xl p-5 shadow-card ${tone}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="tone-text text-sm font-semibold">{label}</p>
        <span className="tone-solid flex h-9 w-9 items-center justify-center rounded-xl">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      </div>
      <p className="mt-2 font-brand text-[2rem] font-extrabold leading-none tabular-nums text-ink">{value}</p>
      <p className="mt-2.5 text-xs text-ink-soft">{note}</p>
    </Link>
  )
}

/** A picture card for one of the three things people come here to do. */
function ActionCard({ to, art, tone, title, text }: { to: string; art: ArtName; tone: string; title: string; text: string }) {
  return (
    <Link to={to} className={`tile-tone lift group flex items-center gap-4 rounded-3xl p-4 pr-5 shadow-card ${tone}`}>
      <ArtImage name={art} className="h-24 w-24 shrink-0 object-contain transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105" />
      <span className="min-w-0 flex-1">
        <span className="block font-brand text-lg font-bold leading-tight text-ink">{title}</span>
        <span className="mt-1 block text-sm leading-snug text-ink-soft">{text}</span>
      </span>
      <ArrowRight className="tone-text h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden />
    </Link>
  )
}

export function HomePage() {
  const user = useAuthStore((s) => s.user)
  const { problem } = useSystemStatus()
  const enabled = Boolean(user)

  useEffect(() => {
    document.title = pageTitle('Home')
  }, [])

  const balance = useQuery({ queryKey: ['wallet-live-balance'], queryFn: () => walletApi.getBalance(), enabled, retry: false })
  const runs = useQuery({ queryKey: ['app-home-runs'], queryFn: () => executionsApi.list({ page: 1, limit: 100 }), enabled })
  const summary = useQuery({ queryKey: ['app-home-summary'], queryFn: () => executionsApi.summary(), enabled })
  const favourites = useQuery({ queryKey: ['app-home-favourites'], queryFn: () => agentsApi.listMyFavorites({ limit: 5 }), enabled })
  const agents = useQuery({ queryKey: ['app-home-suggested'], queryFn: () => marketplaceApi.list({ sort: 'popular', limit: 8 }) })

  const items = runs.data?.items ?? []
  const rate = summary.data ? successRate(summary.data.byStatus) : null
  const firstName = user?.fullName?.trim().split(/\s+/)[0]

  return (
    <div className="space-y-6">
      <PageHero
        art="home"
        title={firstName ? `Hello, ${firstName}` : 'Hello'}
        description="Describe your business and get agents that suit it, or hand a task to one you already know."
      >
        <Link to="/app/advisor" className="btn-gold h-11 px-5 text-sm">
          <Sparkles className="h-4 w-4" aria-hidden /> Find agents for my business
        </Link>
        <Link
          to="/app/run"
          className="inline-flex h-11 items-center gap-2 rounded-full border border-white/40 px-5 text-sm font-semibold text-white hover:border-white/60 hover:bg-white/[0.06]"
        >
          <Play className="h-4 w-4" aria-hidden /> Run an agent
        </Link>
      </PageHero>

      {problem && (
        <p role="status" className="flex items-start gap-3 rounded-2xl border border-wait/25 bg-wait-soft px-5 py-4 text-sm text-wait">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {problem}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat tone="tone-sky" icon={Activity} label="Runs" value={summary.data ? String(summary.data.total) : '—'} note={summary.isError ? 'Could not be loaded' : 'Started by you'} to="/app/runs" />
        <Stat tone="tone-teal" icon={CircleCheck} label="Success rate" value={rate === null ? '—' : `${Math.round(rate * 100)}%`} note={rate === null ? 'No finished runs yet' : 'Of finished runs'} to="/app/runs" />
        <Stat tone="tone-plum" icon={Timer} label="Average time" value={summary.data?.averageDurationMs ? formatDuration(summary.data.averageDurationMs) : '—'} note="Per finished run" to="/app/runs" />
        <Stat
          tone="tone-gold"
          icon={Coins}
          label="Credits"
          value={balance.data ? `₹${(balance.data.balance.creditsInrPaise / 100).toFixed(2)}` : '—'}
          note={
            balance.isError
              ? 'Could not be loaded'
              : balance.data
                ? `and ${(balance.data.balance.adaLovelace / 1_000_000).toFixed(2)} test ADA`
                : 'Loading'
          }
          to="/app/wallet"
        />
      </div>

      <section aria-labelledby="home-agents">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="home-agents" className="type-title text-ink">Agents ready to work</h2>
          <CardLink to="/marketplace">All agents</CardLink>
        </div>
        {agents.isLoading ? (
          <Loading rows={2} />
        ) : agents.isError ? (
          <LoadError message="The marketplace could not be loaded." onRetry={() => void agents.refetch()} />
        ) : (agents.data?.items.length ?? 0) === 0 ? (
          <p className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-ink-soft">No agents are published yet.</p>
        ) : (
          <AgentStage agents={agents.data!.items} />
        )}
      </section>

      <section aria-label="Start something" className="grid gap-4 md:grid-cols-2">
        <ActionCard to="/app/library" art="greet" tone="tone-teal" title="Pick a ready-made agent" text="Agents and agent teams you can use right away, free." />
        <ActionCard to="/app/run" art="run" tone="tone-sky" title="Run an agent" text="Give one agent a task and watch each step." />
        <ActionCard to="/dev/workflows" art="workflow" tone="tone-plum" title="Build an agent team" text="Chain agents so each hands its result to the next." />
        <ActionCard to="/app/wallet" art="wallet" tone="tone-gold" title="Add credits" text="Pay for priced agents from credits or with Cardano." />
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card title="Last 14 days" action={<CardLink to="/app/runs">All runs</CardLink>}>
          {runs.isLoading ? (
            <Loading rows={4} />
          ) : runs.isError ? (
            <LoadError message={`Your runs could not be loaded: ${(runs.error as Error).message}`} onRetry={() => void runs.refetch()} />
          ) : (
            <>
              <RunActivityChart days={runActivity(items)} />
              {(runs.data?.meta.total ?? 0) > items.length && (
                <p className="mt-3 text-xs text-ink-soft">Based on your latest {items.length} runs.</p>
              )}
            </>
          )}
        </Card>

        <Card title="Favourites" action={<CardLink to="/marketplace">Browse</CardLink>}>
          {favourites.isLoading ? (
            <Loading rows={3} />
          ) : favourites.isError ? (
            <LoadError message="Your favourites could not be loaded." onRetry={() => void favourites.refetch()} />
          ) : (favourites.data?.items.length ?? 0) === 0 ? (
            <div className="flex flex-col items-center py-4 text-center">
              <span className="tone-coral tone-chip flex h-14 w-14 items-center justify-center rounded-2xl">
                <Heart className="h-7 w-7" aria-hidden />
              </span>
              <p className="mt-3 text-sm font-medium text-ink">No favourites yet</p>
              <p className="mt-1 max-w-[15rem] text-sm text-ink-soft">Tap the heart on an agent’s page to keep it here.</p>
            </div>
          ) : (
            <ul className="-mx-2">
              {favourites.data?.items.map((a) => (
                <li key={a.id}>
                  <Link to={`/app/run/${a.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-mist">
                    <AgentPortrait agent={a} className="h-12 w-12 shrink-0" />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{a.name}</span>
                    <Play className="h-4 w-4 text-ink-soft" aria-label="Run" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Latest runs" action={<CardLink to="/app/runs">Runs &amp; logs</CardLink>}>
        {runs.isLoading ? (
          <Loading rows={3} />
        ) : runs.isError ? null : items.length === 0 ? (
          <div className="flex flex-col items-center gap-6 py-2 text-center sm:flex-row sm:text-left">
            <ArtImage name="run" className="h-36 w-auto" />
            <div>
              <p className="font-semibold text-ink">No runs yet</p>
              <p className="mt-1 max-w-md text-sm text-ink-soft">Pick an agent and give it a task. Its steps, log and result will be kept here.</p>
              <Link to="/app/run" className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-forge px-4 text-sm font-semibold text-on-primary hover:bg-forge-deep">
                Start your first run <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </div>
        ) : (
          <ul className="-mx-2 divide-y divide-line">
            {items.slice(0, 5).map((run) => (
              <li key={run.id}>
                <Link to={`/app/runs/${run.id}`} className="flex items-center gap-4 rounded-xl px-2 py-3 hover:bg-mist">
                  <AgentPortrait agent={{ name: run.agent.name }} className="h-12 w-12 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{run.agent.name ?? 'Agent'}</span>
                    <span className="block truncate text-sm text-ink-soft">{run.input.message}</span>
                  </span>
                  <span className="hidden text-right text-xs text-ink-soft sm:block">
                    {timeAgo(run.createdAt)}
                    <span className="block tabular-nums">{formatDuration(run.durationMs)}</span>
                  </span>
                  <ExecutionStatusBadge status={run.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
