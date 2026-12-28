import { LayoutGrid, List, SlidersHorizontal } from 'lucide-react'
import { type SortOption } from '@/data/mockAgents'
import { cn } from '@/lib/utils'

interface MarketplaceToolbarProps {
  totalMatches: number
  isFiltered: boolean
  sortBy: SortOption
  onSortChange: (sort: SortOption) => void
  viewMode: 'grid' | 'list'
  onViewModeChange: (mode: 'grid' | 'list') => void
  onOpenMobileFilters: () => void
  /** Live data: totalMatches is the server's real total. */
  isLive?: boolean
}

export function MarketplaceToolbar({
  totalMatches,
  isFiltered,
  sortBy,
  onSortChange,
  viewMode,
  onViewModeChange,
  onOpenMobileFilters,
  isLive = false,
}: MarketplaceToolbarProps) {
  const noun = totalMatches === 1 ? 'agent' : 'agents'
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
          All AI Agents
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
          {isLive
            ? isFiltered
              ? `Showing ${totalMatches} matching published ${noun}`
              : `${totalMatches} published ${noun}`
            : isFiltered
              ? `Showing ${totalMatches} matching demo ${noun}`
              : '2,500+ agents available (illustrative demo data)'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {/* Mobile Filter Trigger */}
        <button
          type="button"
          onClick={onOpenMobileFilters}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:border-emerald-200 hover:text-forge lg:hidden cursor-pointer"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filters
        </button>

        {/* Sort Dropdown */}
        <div className="relative">
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            aria-label="Sort agents"
            className="h-9 rounded-xl border border-slate-200 bg-white pl-3 pr-8 text-xs font-medium text-ink shadow-2xs outline-none transition-colors hover:border-emerald-200 focus:border-forge cursor-pointer"
          >
            <option value="popular">Sort by: Popular</option>
            <option value="highest-rated">Sort by: Highest Rated</option>
            <option value="newest">Sort by: Newest</option>
          </select>
        </div>

        {/* Grid / List View Toggle */}
        <div
          className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-0.5"
          role="group"
          aria-label="View mode"
        >
          <button
            type="button"
            onClick={() => onViewModeChange('grid')}
            aria-label="Grid view"
            aria-pressed={viewMode === 'grid'}
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer',
              viewMode === 'grid'
                ? 'bg-forge text-on-primary shadow-2xs'
                : 'text-slate-500 hover:text-ink'
            )}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('list')}
            aria-label="List view"
            aria-pressed={viewMode === 'list'}
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer',
              viewMode === 'list'
                ? 'bg-forge text-on-primary shadow-2xs'
                : 'text-slate-500 hover:text-ink'
            )}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
