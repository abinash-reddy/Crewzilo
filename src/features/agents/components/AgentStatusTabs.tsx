import { Filter, LayoutGrid, List, Search } from 'lucide-react'
import { useMyAgentsStore } from '@/features/agents/store/useMyAgentsStore'
import type { AgentLifecycleStatus } from '@/features/agents/types/agentManagementTypes'
import { cn } from '@/lib/utils'

export type StatusTabValue = 'All' | AgentLifecycleStatus

interface AgentStatusTabsProps {
  activeTab: StatusTabValue
  onTabChange: (tab: StatusTabValue) => void
  viewMode: 'table' | 'grid'
  onViewModeChange: (mode: 'table' | 'grid') => void
  searchQuery: string
  onSearchChange: (q: string) => void
  filtersOpen: boolean
  onToggleFilters: () => void
}

export function AgentStatusTabs({
  activeTab,
  onTabChange,
  viewMode,
  onViewModeChange,
  searchQuery,
  onSearchChange,
  filtersOpen,
  onToggleFilters,
}: AgentStatusTabsProps) {
  const agents = useMyAgentsStore((s) => s.agents)

  const tabs: { id: StatusTabValue; label: string; count: number }[] = [
    { id: 'All', label: 'All Agents', count: agents.length },
    {
      id: 'Published',
      label: 'Published',
      count: agents.filter((a) => a.status === 'Published').length,
    },
    {
      id: 'Draft',
      label: 'Drafts',
      count: agents.filter((a) => a.status === 'Draft').length,
    },
    {
      id: 'Unpublished',
      label: 'Unpublished',
      count: agents.filter((a) => a.status === 'Unpublished').length,
    },
    {
      id: 'Archived',
      label: 'Archived',
      count: agents.filter((a) => a.status === 'Archived').length,
    },
  ]

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/85 bg-white p-3 shadow-card lg:flex-row lg:items-center lg:justify-between">
      {/* Status Tabs */}
      <div
        role="tablist"
        aria-label="Agent lifecycle status tabs"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0"
      >
        {tabs.map((t) => {
          const active = activeTab === t.id
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(t.id)}
              className={cn(
                'shrink-0 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                active
                  ? 'bg-gradient-to-r from-forge to-forge-deep text-on-primary shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-ink'
              )}
            >
              {t.label} ({t.count})
            </button>
          )
        })}
      </div>

      {/* Right Controls: View Toggle, Search, Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5"
          role="group"
          aria-label="Layout view toggle"
        >
          <button
            type="button"
            onClick={() => onViewModeChange('grid')}
            aria-label="Grid view"
            aria-pressed={viewMode === 'grid'}
            className={cn(
              'flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer',
              viewMode === 'grid'
                ? 'bg-forge text-on-primary'
                : 'text-slate-500 hover:text-ink'
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('table')}
            aria-label="Table view"
            aria-pressed={viewMode === 'table'}
            className={cn(
              'flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer',
              viewMode === 'table'
                ? 'bg-forge text-on-primary'
                : 'text-slate-500 hover:text-ink'
            )}
          >
            <List className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="relative flex-1 sm:flex-initial">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search agents..."
            aria-label="Search my agents"
            className="h-8 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-2.5 text-xs outline-none focus:border-forge sm:w-44"
          />
        </div>

        <button
          type="button"
          onClick={onToggleFilters}
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors cursor-pointer',
            filtersOpen
              ? 'border-forge bg-emerald-50 text-forge'
              : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-200'
          )}
        >
          <Filter className="h-3.5 w-3.5" />
          Filter
        </button>
      </div>
    </div>
  )
}
