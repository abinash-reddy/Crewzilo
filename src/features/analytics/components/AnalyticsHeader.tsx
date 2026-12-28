import { PageHero } from '@/components/ui/PageHero'
import { Calendar, Download, RefreshCw, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AnalyticsDateRange } from '@/features/analytics/types/analyticsTypes'

interface AnalyticsHeaderProps {
  dateRange: AnalyticsDateRange
  onDateRangeChange: (range: AnalyticsDateRange) => void
  onOpenExport: () => void
  onRefresh: () => void
  isRefreshing: boolean
  filtersOpen: boolean
  onToggleFilters: () => void
}

export function AnalyticsHeader({
  dateRange,
  onDateRangeChange,
  onOpenExport,
  onRefresh,
  isRefreshing,
  filtersOpen,
  onToggleFilters,
}: AnalyticsHeaderProps) {
  return (
    <PageHero
      art="insights"
      title="Analytics"
      description="Performance, usage and cost of your agents over time."
    >
            <div className="relative inline-flex items-center">
              <Calendar className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-forge" />
              <select
                value={dateRange}
                onChange={(e) =>
                  onDateRangeChange(e.target.value as AnalyticsDateRange)
                }
                aria-label="Select analytics date range"
                className="h-9 rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs font-semibold text-ink shadow-2xs outline-none focus:border-forge cursor-pointer"
              >
                <option value="7D">Last 7 Days</option>
                <option value="30D">Last 30 Days</option>
                <option value="90D">Last 90 Days</option>
                <option value="1Y">Last Year</option>
                <option value="custom">Custom Range</option>
              </select>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onToggleFilters}
              className={`h-9 text-xs ${filtersOpen ? 'border-forge bg-emerald-50 text-forge' : ''}`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenExport}
              className="h-9 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Export Report
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRefresh}
              aria-label="Refresh Dashboard"
              className="h-9 px-3 text-xs"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-forge' : ''}`}
              />
            </Button>
    </PageHero>
  )
}
