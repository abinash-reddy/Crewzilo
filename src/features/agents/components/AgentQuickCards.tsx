import { Link } from 'react-router-dom'
import { Coins, MoreHorizontal, Play } from 'lucide-react'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import { useMyAgentsStore } from '@/features/agents/store/useMyAgentsStore'
import type { ManagedAgentRecord } from '@/features/agents/types/agentManagementTypes'

export function AgentQuickCards({
  onOpenDrawer,
}: {
  onOpenDrawer: (agent: ManagedAgentRecord) => void
}) {
  const agents = useMyAgentsStore((s) => s.agents)
  const selectInsightsAgent = useMyAgentsStore((s) => s.selectInsightsAgent)

  const featuredIds = ['codegen-pro', 'research-ai', 'marketsense', 'supportbot']
  const quickCards = featuredIds
    .map((id) => agents.find((a) => a.id === id))
    .filter((a): a is ManagedAgentRecord => Boolean(a))

  if (quickCards.length === 0) return null

  return (
    <section aria-label="Highlighted Agents">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {quickCards.map((agent) => (
          <div
            key={agent.id}
            onClick={() => {
              selectInsightsAgent(agent.id)
              onOpenDrawer(agent)
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                selectInsightsAgent(agent.id)
                onOpenDrawer(agent)
              }
            }}
            className="group flex flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-soft cursor-pointer"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <AgentPortrait agent={agent} className="h-14 w-14 shrink-0 rounded-xl" />
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-sm font-bold text-ink group-hover:text-forge">
                      {agent.name}
                    </h3>
                    <span className="inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-forge-bright">
                      {agent.status}
                    </span>
                  </div>
                </div>

                <Link
                  to={`/agents/${agent.id}`}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`Open ${agent.name} details page`}
                  className="text-slate-400 hover:text-forge"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Link>
              </div>

              <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                {agent.description}
              </p>
            </div>

            <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-ink">
                <Play className="h-3 w-3 text-forge" />
                {agent.executionsLabel}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-ink">
                <Coins className="h-3 w-3 text-forge" />
                {agent.earningsAda} ADA
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
