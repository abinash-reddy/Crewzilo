import { SearchX } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface EmptyStateProps {
  onClearFilters: () => void
}

export function EmptyState({ onClearFilters }: EmptyStateProps) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center shadow-card">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-forge">
        <SearchX className="h-7 w-7" />
      </div>
      <h3 className="mt-4 font-display text-lg font-semibold text-ink">
        No matching AI agents found
      </h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
        No demo agents matched your current search or filter combination. Try
        adjusting your rating, pricing, or category filters.
      </p>
      <Button
        variant="outline"
        onClick={onClearFilters}
        className="mt-6"
      >
        Clear All Filters
      </Button>
    </div>
  )
}
