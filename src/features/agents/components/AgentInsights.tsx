import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Code2,
  Coins,
  Play,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AgentPerformanceChart } from '@/features/agents/components/AgentPerformanceChart'
import { useMyAgentsStore } from '@/features/agents/store/useMyAgentsStore'
import type { ManagedAgentRecord } from '@/features/agents/types/agentManagementTypes'
import { cn } from '@/lib/utils'

export function AgentInsights() {
  const agents = useMyAgentsStore((s) => s.agents)
  const selectedInsightsId = useMyAgentsStore((s) => s.selectedInsightsId)
  const updateAgentVisibility = useMyAgentsStore(
    (s) => s.updateAgentVisibility
  )

  const isLive = useMyAgentsStore((s) => s.mode === 'live')
  const updateLiveVisibility = useMyAgentsStore((s) => s.updateLiveVisibility)
  const [tab, setTab] = useState<'Performance' | 'Usage' | 'Settings'>(
    'Performance'
  )
  const [dateRange, setDateRange] = useState('30D')
  const [visBusy, setVisBusy] = useState(false)
  const [visMessage, setVisMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const agent =
    agents.find((a) => a.id === selectedInsightsId) ?? agents[0]

  if (!agent) return null

  if (isLive) {
    const canEdit = agent.permissions?.canEdit ?? false
    const changeVisibility = async (visibility: ManagedAgentRecord['visibility']) => {
      setVisBusy(true)
      setVisMessage(null)
      const res = await updateLiveVisibility(agent.id, visibility)
      setVisMessage({ ok: res.ok, text: res.message })
      setVisBusy(false)
    }
    return (
      <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
        <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink">
          <BarChart3 className="h-4 w-4 text-forge" />
          Agent Insights
        </span>
        <div className="mt-3 border-t border-slate-100 pt-3">
          <p className="truncate font-display text-sm font-bold text-ink">{agent.name}</p>
          <p className="font-mono text-xs text-slate-500">
            {agent.version} · {agent.status}
            {agent.teamName ? ` · ${agent.teamName}` : ''}
          </p>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-2.5 text-center">
          {[
            ['Executions', agent.executionsLabel],
            ['Favourites', String(agent.favoriteCount ?? 0)],
            ['Reviews', String(agent.reviewCount ?? 0)],
            ['Rating', agent.ratingAvg != null ? agent.ratingAvg.toFixed(1) : 'No reviews'],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
              <dd className="font-display text-sm font-bold text-ink">{value}</dd>
              <dt className="text-xs text-slate-500">{label}</dt>
            </div>
          ))}
        </dl>
        <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-500">
          Usage charts, users, earnings and success rate need agent execution and C402 payments, which are not
          available yet.
        </p>
        <div className="mt-4 flex items-center justify-between text-xs">
          <label htmlFor="live-visibility" className="font-medium text-slate-600">
            Visibility
          </label>
          <select
            id="live-visibility"
            value={agent.visibility}
            disabled={!canEdit || visBusy || agent.status === 'Archived'}
            onChange={(e) => void changeVisibility(e.target.value as ManagedAgentRecord['visibility'])}
            className="h-8 rounded-lg border border-slate-200 px-2 font-medium disabled:opacity-60"
          >
            <option value="Private">Private</option>
            {agent.teamName && <option value="Team">Team</option>}
            <option value="Unlisted">Unlisted</option>
            <option value="Public">Public</option>
          </select>
        </div>
        {agent.status === 'Published' && canEdit && (
          <p className="mt-1 text-xs text-slate-400">Unpublish before changing the visibility of a listed agent.</p>
        )}
        {visMessage && (
          <p role={visMessage.ok ? 'status' : 'alert'} className={cn('mt-2 text-xs', visMessage.ok ? 'text-emerald-700' : 'text-rose-600')}>
            {visMessage.text}
          </p>
        )}
        <Link to={`/agents/${agent.id}`} className="mt-4 block">
          <Button variant="outline" size="sm" className="w-full text-xs">
            View agent page
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </div>
    )
  }

  const chartScale =
    dateRange === '7D' ? 0.35 : dateRange === '90D' ? 2.1 : 1

  return (
    <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex items-center justify-between gap-2 pb-3">
        <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink">
          <BarChart3 className="h-4 w-4 text-forge" />
          Agent Insights
        </span>

        <select
          value={dateRange}
          onChange={(e) => setDateRange(e.target.value)}
          aria-label="Agent insights date range"
          className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-600 cursor-pointer"
        >
          <option value="7D">Last 7 Days</option>
          <option value="30D">Last 30 Days</option>
          <option value="90D">Last 90 Days</option>
        </select>
      </div>

      {/* Selected Agent Summary */}
      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white',
              agent.iconGradient
            )}
          >
            <Code2 className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold text-ink">
              {agent.name}
            </p>
            <p className="font-mono text-xs text-slate-500">
              {agent.version}
            </p>
          </div>
        </div>

        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-forge-bright">
          {agent.status}
        </span>
      </div>

      {/* Tabs */}
      <div className="mt-4 grid grid-cols-3 rounded-xl border border-slate-200/80 bg-slate-50 p-1">
        {(['Performance', 'Usage', 'Settings'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              'rounded-lg py-1.5 text-xs font-semibold transition-all cursor-pointer',
              tab === t
                ? 'bg-forge text-on-primary shadow-2xs'
                : 'text-slate-600 hover:text-ink'
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="mt-4">
        {tab === 'Performance' && (
          <div className="space-y-4">
            <AgentPerformanceChart scale={chartScale} />

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-center">
                <Play className="mx-auto h-3.5 w-3.5 text-forge" />
                <p className="mt-1 font-display text-sm font-bold text-ink">
                  {agent.executionsLabel}
                </p>
                <p className="text-xs text-slate-500">Executions</p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-center">
                <Users className="mx-auto h-3.5 w-3.5 text-forge" />
                <p className="mt-1 font-display text-sm font-bold text-ink">
                  {agent.usersLabel}
                </p>
                <p className="text-xs text-slate-500">Users</p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-center">
                <Coins className="mx-auto h-3.5 w-3.5 text-forge" />
                <p className="mt-1 font-display text-sm font-bold text-ink">
                  {agent.earningsAda} ADA
                </p>
                <p className="text-xs text-slate-500">Earnings</p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-center">
                <CheckCircle2 className="mx-auto h-3.5 w-3.5 text-forge-bright" />
                <p className="mt-1 font-display text-sm font-bold text-ink">
                  {agent.successRatePct}%
                </p>
                <p className="text-xs text-slate-500">Success</p>
              </div>
            </div>
          </div>
        )}

        {tab === 'Usage' && (
          <div className="space-y-2.5 text-xs">
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <p className="font-semibold text-ink">
                Daily Executions (Demo)
              </p>
              <p className="mt-0.5 text-slate-600">
                ~{Math.max(12, Math.round(agent.executions / 30)).toLocaleString()}{' '}
                runs / day
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <p className="font-semibold text-ink">
                Peak Execution Window
              </p>
              <p className="mt-0.5 text-slate-600">
                10:00 AM – 04:00 PM UTC (Demo)
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <p className="font-semibold text-ink">Model Runtime</p>
              <p className="mt-0.5 text-slate-600">{agent.model}</p>
            </div>
          </div>
        )}

        {tab === 'Settings' && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <label className="font-medium text-slate-600">Visibility</label>
              <select
                value={agent.visibility}
                onChange={(e) =>
                  updateAgentVisibility(
                    agent.id,
                    e.target.value as ManagedAgentRecord['visibility']
                  )
                }
                aria-label="Agent visibility"
                className="h-8 rounded-lg border border-slate-200 px-2 font-medium"
              >
                <option value="Public">Public</option>
                <option value="Unlisted">Unlisted</option>
                <option value="Private">Private</option>
              </select>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Daily Limit</span>
              <span className="font-semibold text-ink">
                {agent.dailyLimit.toLocaleString()} runs
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Marketplace Status</span>
              <span className="font-semibold text-forge-bright">
                {agent.status}
              </span>
            </div>
          </div>
        )}
      </div>

      <p className="mt-3 text-center text-xs text-slate-400">
        All insights shown are illustrative demonstration data.
      </p>

      <Link
        to={`/dev/analytics?agent=${agent.id}`}
        className="mt-3 block"
      >
        <Button variant="outline" size="sm" className="w-full text-xs">
          View Full Analytics
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </Link>
    </div>
  )
}
