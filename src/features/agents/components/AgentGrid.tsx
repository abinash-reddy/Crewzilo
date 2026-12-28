import { AgentRowActions } from '@/features/agents/components/AgentRowActions'
import type { ManagedAgentRecord } from '@/features/agents/types/agentManagementTypes'
import { cn } from '@/lib/utils'

interface AgentGridProps {
  agents: ManagedAgentRecord[]
  selectedIds: string[]
  onToggleSelect: (id: string) => void
  onSelectRow: (agent: ManagedAgentRecord) => void
  onDuplicate: (agent: ManagedAgentRecord) => void
  onRequestPublishToggle: (agent: ManagedAgentRecord) => void
  onRequestArchive: (agent: ManagedAgentRecord) => void
  onRequestDelete: (agent: ManagedAgentRecord) => void
}

export function AgentGrid({
  agents,
  selectedIds,
  onToggleSelect,
  onSelectRow,
  onDuplicate,
  onRequestPublishToggle,
  onRequestArchive,
  onRequestDelete,
}: AgentGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {agents.map((agent) => {
        const checked = selectedIds.includes(agent.id)
        return (
          <div
            key={agent.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200/85 bg-slate-50/40 p-4 transition-colors hover:border-emerald-200 hover:bg-white"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleSelect(agent.id)}
                    aria-label={`Select ${agent.name}`}
                    className="h-4 w-4 accent-forge cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => onSelectRow(agent)}
                    className="font-display text-sm font-bold text-ink hover:text-forge cursor-pointer"
                  >
                    {agent.name}
                  </button>
                </div>

                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-xs font-semibold',
                    agent.status === 'Published'
                      ? 'bg-emerald-50 text-forge-bright'
                      : agent.status === 'Draft'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-slate-100 text-slate-500'
                  )}
                >
                  {agent.status}
                </span>
              </div>

              <p className="mt-2 text-xs text-slate-600">{agent.description}</p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
              <span className="font-semibold text-ink">
                {agent.executionsLabel} runs{agent.metricsAvailable === false ? '' : ` · ${agent.earningsAda} ADA`}
              </span>
              <AgentRowActions
                agent={agent}
                onDuplicate={onDuplicate}
                onRequestPublishToggle={onRequestPublishToggle}
                onRequestArchive={onRequestArchive}
                onRequestDelete={onRequestDelete}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}
