import {
  Box,
  CheckCircle2,
  Coins,
  FileText,
  PauseCircle,
  Zap,
} from 'lucide-react'
import { useMyAgentsStore } from '@/features/agents/store/useMyAgentsStore'

export function AgentStats() {
  const agents = useMyAgentsStore((s) => s.agents)
  const isLive = useMyAgentsStore((s) => s.mode === 'live')
  // Live mode shows real counts only; demo trend deltas are never mixed in.
  const delta = (demo: string, live = 'From server') => (isLive ? live : demo)

  const totalCount = agents.length
  const publishedCount = agents.filter((a) => a.status === 'Published').length
  const draftCount = agents.filter((a) => a.status === 'Draft').length
  const unpublishedCount = agents.filter(
    (a) => a.status === 'Unpublished'
  ).length

  const totalExecutions = agents.reduce((sum, a) => sum + a.executions, 0)
  const totalEarningsAda = agents.reduce((sum, a) => sum + a.earningsAda, 0)

  const execDisplay =
    totalExecutions >= 1000
      ? `${(totalExecutions / 1000).toFixed(1)}K`
      : String(totalExecutions)

  const cards = [
    {
      label: 'Total Agents',
      value: String(totalCount),
      delta: delta('+3 new (Demo)'),
      deltaColor: 'text-forge-bright',
      icon: Box,
      iconBg: 'bg-emerald-50 border-emerald-100 text-forge',
    },
    {
      label: 'Published',
      value: String(publishedCount),
      delta: delta('+33% (Demo)'),
      deltaColor: 'text-forge-bright',
      icon: CheckCircle2,
      iconBg: 'bg-emerald-50 border-emerald-100 text-forge-bright',
    },
    {
      label: 'Drafts',
      value: String(draftCount),
      delta: delta('No change (Demo)'),
      deltaColor: 'text-slate-400',
      icon: FileText,
      iconBg: 'bg-emerald-50 border-emerald-100 text-emerald-600',
    },
    {
      label: 'Unpublished',
      value: String(unpublishedCount),
      delta: delta('-50% (Demo)'),
      deltaColor: 'text-rose-500',
      icon: PauseCircle,
      iconBg: 'bg-rose-50 border-rose-100 text-rose-500',
    },
    {
      label: 'Total Executions',
      value: execDisplay,
      delta: delta('+32% (Demo)', 'Runs of the agents listed'),
      deltaColor: 'text-forge-bright',
      icon: Zap,
      iconBg: 'bg-emerald-50 border-emerald-100 text-forge',
    },
    {
      label: 'Total Earnings',
      value: `${totalEarningsAda.toFixed(2)} ADA`,
      delta: delta('+21% (Demo)', 'C402 payments not enabled'),
      deltaColor: 'text-forge-bright',
      icon: Coins,
      iconBg: 'bg-emerald-50 border-emerald-100 text-forge',
    },
  ]

  return (
    <section aria-label={isLive ? 'My Agents statistics' : 'My Agents Statistics (Illustrative Demo Data)'}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {cards.map((c) => {
          const Icon = c.icon
          return (
            <div
              key={c.label}
              className="rounded-2xl border border-slate-200/85 bg-white p-3.5 shadow-card"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${c.iconBg}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-slate-500">
                    {c.label}
                  </p>
                  <p className="font-display text-base font-bold text-ink">
                    {c.value}
                  </p>
                </div>
              </div>
              <p className={`mt-2 text-xs font-semibold ${c.deltaColor}`}>
                {c.delta}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
