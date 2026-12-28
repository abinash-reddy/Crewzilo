import { PageHero } from '@/components/ui/PageHero'
import { Calendar, Download, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { RevenueDateRange } from '@/features/revenue/types/revenueTypes'

interface RevenueHeaderProps {
  dateRange: RevenueDateRange
  onDateRangeChange: (range: RevenueDateRange) => void
  onExportReport: () => void
  onRefresh: () => void
  isRefreshing: boolean
}

export function RevenueHeader({
  dateRange,
  onDateRangeChange,
  onExportReport,
  onRefresh,
  isRefreshing,
}: RevenueHeaderProps) {
  return (
    <PageHero
      art="wallet"
      title="Earnings & payouts"
      description="What your agents earn per run, and how it reaches your wallet."
    >
            <div className="relative inline-flex items-center">
              <Calendar className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-forge" />
              <select
                value={dateRange}
                onChange={(e) =>
                  onDateRangeChange(e.target.value as RevenueDateRange)
                }
                aria-label="Select revenue date range"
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
              onClick={onExportReport}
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
              aria-label="Refresh revenue dashboard"
              className="h-9 px-3 text-xs"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-forge' : ''}`}
              />
              Refresh
            </Button>
    </PageHero>
  )
}
