import { AgentCard, AgentListItem } from '@/components/marketplace/AgentCard'
import type { MarketplaceCardAgent } from '@/features/agents/adapters/marketplaceAdapters'

interface AgentGridProps {
  agents: MarketplaceCardAgent[]
  viewMode: 'grid' | 'list'
  favorites: string[]
  onToggleFavorite: (id: string) => void
}

export function AgentGrid({
  agents,
  viewMode,
  favorites,
  onToggleFavorite,
}: AgentGridProps) {
  if (viewMode === 'list') {
    return (
      <div className="space-y-4">
        {agents.map((agent, idx) => (
          <AgentListItem
            key={agent.id}
            agent={agent}
            isFavorite={favorites.includes(agent.id)}
            onToggleFavorite={onToggleFavorite}
            index={idx}
          />
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
      {agents.map((agent, idx) => (
        <AgentCard
          key={agent.id}
          agent={agent}
          isFavorite={favorites.includes(agent.id)}
          onToggleFavorite={onToggleFavorite}
          index={idx}
        />
      ))}
    </div>
  )
}
