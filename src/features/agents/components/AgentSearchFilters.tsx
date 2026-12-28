import type { AgentSortOption } from '@/features/agents/types/agentManagementTypes'

interface AgentSearchFiltersProps {
  open: boolean
  category: string
  onCategoryChange: (cat: string) => void
  statusFilter: string
  onStatusFilterChange: (st: string) => void
  sortBy: AgentSortOption
  onSortByChange: (sort: AgentSortOption) => void
  onReset: () => void
}

export function AgentSearchFilters({
  open,
  category,
  onCategoryChange,
  statusFilter,
  onStatusFilterChange,
  sortBy,
  onSortByChange,
  onReset,
}: AgentSearchFiltersProps) {
  if (!open) return null

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card">
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div>
          <label className="mr-2 font-semibold text-slate-600">Category:</label>
          <select
            value={category}
            onChange={(e) => onCategoryChange(e.target.value)}
            aria-label="Filter by category"
            className="h-8 rounded-lg border border-slate-200 px-2.5 font-medium"
          >
            <option value="All">All Categories</option>
            <option value="Coding">Coding</option>
            <option value="Research">Research</option>
            <option value="Business">Business</option>
            <option value="Productivity">Productivity</option>
            <option value="Analytics">Analytics</option>
            <option value="Marketing">Marketing</option>
            <option value="Education">Education</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <div>
          <label className="mr-2 font-semibold text-slate-600">Status:</label>
          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            aria-label="Filter by status"
            className="h-8 rounded-lg border border-slate-200 px-2.5 font-medium"
          >
            <option value="All">All Statuses</option>
            <option value="Published">Published</option>
            <option value="Draft">Draft</option>
            <option value="Unpublished">Unpublished</option>
            <option value="Archived">Archived</option>
          </select>
        </div>

        <div>
          <label className="mr-2 font-semibold text-slate-600">Sort by:</label>
          <select
            value={sortBy}
            onChange={(e) => onSortByChange(e.target.value as AgentSortOption)}
            aria-label="Sort agents"
            className="h-8 rounded-lg border border-slate-200 px-2.5 font-medium"
          >
            <option value="earnings">Earnings</option>
            <option value="executions">Executions</option>
            <option value="name">Name</option>
            <option value="updated">Last Updated</option>
            <option value="created">Creation Date</option>
          </select>
        </div>
      </div>

      <button
        type="button"
        onClick={onReset}
        className="text-xs font-semibold text-forge hover:underline cursor-pointer"
      >
        Reset Filters
      </button>
    </div>
  )
}
