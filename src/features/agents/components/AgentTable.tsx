import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import { AgentRowActions } from '@/features/agents/components/AgentRowActions'
import type { ManagedAgentRecord } from '@/features/agents/types/agentManagementTypes'
import { cn } from '@/lib/utils'

interface AgentTableProps {
  agents: ManagedAgentRecord[]
  selectedIds: string[]
  onToggleSelect: (id: string) => void
  onToggleSelectAll: () => void
  onSelectRow: (agent: ManagedAgentRecord) => void
  onDuplicate: (agent: ManagedAgentRecord) => void
  onRequestPublishToggle: (agent: ManagedAgentRecord) => void
  onRequestArchive: (agent: ManagedAgentRecord) => void
  onRequestDelete: (agent: ManagedAgentRecord) => void
}

export function AgentTable({
  agents,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  onSelectRow,
  onDuplicate,
  onRequestPublishToggle,
  onRequestArchive,
  onRequestDelete,
}: AgentTableProps) {
  const allSelected =
    agents.length > 0 && agents.every((a) => selectedIds.includes(a.id))

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[740px] border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <th className="pb-3 pr-2">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={onToggleSelectAll}
                aria-label="Select all visible agents"
                className="h-4 w-4 rounded border-slate-300 accent-forge cursor-pointer"
              />
            </th>
            <th className="pb-3 pr-3">Agent</th>
            <th className="pb-3 pr-3">Category</th>
            <th className="pb-3 pr-3">Version</th>
            <th className="pb-3 pr-3">Executions</th>
            <th className="pb-3 pr-3">Users</th>
            <th className="pb-3 pr-3">Earnings (ADA)</th>
            <th className="pb-3 pr-3">Status</th>
            <th className="pb-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {agents.map((agent) => {
            const checked = selectedIds.includes(agent.id)
            return (
              <tr key={agent.id} className="hover:bg-slate-50/70">
                <td className="py-3 pr-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleSelect(agent.id)}
                    aria-label={`Select ${agent.name}`}
                    className="h-4 w-4 rounded border-slate-300 accent-forge cursor-pointer"
                  />
                </td>
                <td className="py-3 pr-3">
                  <button
                    type="button"
                    onClick={() => onSelectRow(agent)}
                    className="flex items-center gap-2.5 text-left font-display text-sm font-semibold text-ink hover:text-forge cursor-pointer"
                  >
                    <AgentPortrait agent={agent} className="h-12 w-12 shrink-0 rounded-xl" />
                    <span>{agent.name}</span>
                  </button>
                </td>
                <td className="py-3 pr-3">
                  <span className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-forge">
                    {agent.category}
                  </span>
                </td>
                <td className="py-3 pr-3 font-mono text-slate-600">
                  {agent.version}
                </td>
                <td className="py-3 pr-3 font-medium text-slate-700">
                  {agent.executionsLabel}
                </td>
                <td className="py-3 pr-3 font-medium text-slate-700">
                  {agent.usersLabel}
                </td>
                <td className="py-3 pr-3 font-bold text-ink">
                  {agent.metricsAvailable === false ? '—' : `${agent.earningsAda.toFixed(2)} ADA`}
                </td>
                <td className="py-3 pr-3">
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                      agent.status === 'Published'
                        ? 'bg-emerald-50 text-forge-bright'
                        : agent.status === 'Draft'
                          ? 'bg-amber-50 text-amber-700'
                          : agent.status === 'Unpublished'
                            ? 'bg-rose-50 text-rose-600'
                            : 'bg-slate-100 text-slate-500'
                    )}
                  >
                    {agent.status}
                  </span>
                </td>
                <td className="py-3 text-right">
                  <AgentRowActions
                    agent={agent}
                    onDuplicate={onDuplicate}
                    onRequestPublishToggle={onRequestPublishToggle}
                    onRequestArchive={onRequestArchive}
                    onRequestDelete={onRequestDelete}
                  />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
