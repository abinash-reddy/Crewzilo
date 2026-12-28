import { Link } from 'react-router-dom'
import {
  BarChart3,
  Code2,
  Database,
  FileSearch,
  Headphones,
  Megaphone,
  Plus,
} from 'lucide-react'
import { PLAYGROUND_AGENT_PRESETS } from '@/features/playground/data/playgroundMockData'
import { usePlaygroundStore } from '@/features/playground/store/usePlaygroundStore'
import type { MarketplaceAgent } from '@/data/mockAgents'
import { cn } from '@/lib/utils'

function SmallAgentTile({
  iconName,
  gradient,
}: {
  iconName: MarketplaceAgent['iconName']
  gradient: string
}) {
  const Icon =
    iconName === 'code'
      ? Code2
      : iconName === 'file-search'
        ? FileSearch
        : iconName === 'bar-chart'
          ? BarChart3
          : iconName === 'headphones'
            ? Headphones
            : iconName === 'database'
              ? Database
              : Megaphone

  return (
    <span
      className={cn(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-2xs',
        gradient
      )}
    >
      <Icon className="h-4 w-4" />
    </span>
  )
}

export function AgentListPanel({
  onAgentPicked,
}: {
  onAgentPicked?: () => void
}) {
  const selectedAgentId = usePlaygroundStore((s) => s.selectedAgentId)
  const selectAgent = usePlaygroundStore((s) => s.selectAgent)

  return (
    <div className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card">
      <div className="flex items-center justify-between gap-2 pb-3">
        <h2 className="font-display text-sm font-bold text-ink">
          My Agents ({PLAYGROUND_AGENT_PRESETS.length})
        </h2>
        <Link
          to="/dev/agents/new"
          aria-label="Create new agent"
          title="Create New Agent"
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-emerald-200 hover:text-forge"
        >
          <Plus className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="space-y-2">
        {PLAYGROUND_AGENT_PRESETS.map((preset) => {
          const active = preset.agent.id === selectedAgentId
          return (
            <button
              key={preset.agent.id}
              type="button"
              onClick={() => {
                selectAgent(preset.agent.id)
                onAgentPicked?.()
              }}
              className={cn(
                'flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-all cursor-pointer',
                active
                  ? 'border-forge/50 bg-emerald-50/75 shadow-2xs'
                  : 'border-transparent hover:border-slate-200 hover:bg-slate-50/80'
              )}
            >
              <SmallAgentTile
                iconName={preset.agent.iconName}
                gradient={preset.agent.iconGradient}
              />
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    'truncate font-display text-xs font-semibold',
                    active ? 'text-forge' : 'text-ink'
                  )}
                >
                  {preset.agent.name}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {preset.agent.category} · {preset.pricingShort}
                </p>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
