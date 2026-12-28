import { useState } from 'react'
import { DeveloperLayout } from '@/components/developer/DeveloperLayout'
import { AgentPerformanceTable } from '@/features/analytics/components/AgentPerformanceTable'
import { AnalyticsFilters } from '@/features/analytics/components/AnalyticsFilters'
import { AnalyticsHeader } from '@/features/analytics/components/AnalyticsHeader'
import { AnalyticsStats } from '@/features/analytics/components/AnalyticsStats'
import { CostRevenueChart } from '@/features/analytics/components/CostRevenueChart'
import { ExecutionsByAgent } from '@/features/analytics/components/ExecutionsByAgent'
import { ExecutionStatusChart } from '@/features/analytics/components/ExecutionStatusChart'
import { ExecutionTrendsChart } from '@/features/analytics/components/ExecutionTrendsChart'
import { ExportReport } from '@/features/analytics/components/ExportReport'
import { KeyInsights } from '@/features/analytics/components/KeyInsights'
import { ModelTokenUsage } from '@/features/analytics/components/ModelTokenUsage'
import { UsageLocations } from '@/features/analytics/components/UsageLocations'
import { UserGrowthChart } from '@/features/analytics/components/UserGrowthChart'
import type { AnalyticsFilterState } from '@/features/analytics/types/analyticsTypes'
import { ExecutionActivityCard } from '@/features/executions/components/ExecutionActivityCard'

const DEFAULT_FILTERS: AnalyticsFilterState = {
  dateRange: '30D',
  agentId: 'All',
  model: 'All',
  status: 'All',
  category: 'All',
  pricing: 'All',
}

export function AnalyticsPage() {
  const [filters, setFilters] = useState<AnalyticsFilterState>(DEFAULT_FILTERS)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const updateFilters = (patch: Partial<AnalyticsFilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }))
  }

  const handleRefresh = () => {
    setIsRefreshing(true)
    window.setTimeout(() => {
      setIsRefreshing(false)
      setToast('Refreshed local demonstration analytics metrics.')
    }, 350)
  }

  return (
    <DeveloperLayout
      mobileTitle="Analytics & Performance"
      mobileSubtitle="Demo Usage & Cost Insights"
    >
      <AnalyticsHeader
        dateRange={filters.dateRange}
        onDateRangeChange={(dateRange) => updateFilters({ dateRange })}
        onOpenExport={() => setExportOpen(true)}
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
        filtersOpen={filtersOpen}
        onToggleFilters={() => setFiltersOpen((prev) => !prev)}
      />

      {toast && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-2 text-xs text-slate-700">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="font-semibold text-forge cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <ExecutionActivityCard note="Real counts and durations from the execution runtime. The charts below remain illustrative demo data; revenue, cost and token figures are not measured." />

      <AnalyticsFilters
        open={filtersOpen}
        filters={filters}
        onChange={updateFilters}
        onClear={() => setFilters(DEFAULT_FILTERS)}
      />

      {/* Row 1: 5 KPI Sparkline Cards */}
      <AnalyticsStats dateRange={filters.dateRange} />

      {/* Row 2: Execution Trends + Executions by Agent + Key Insights */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-5">
          <ExecutionTrendsChart dateRange={filters.dateRange} />
        </div>
        <div className="min-w-0 lg:col-span-4">
          <ExecutionsByAgent
            dateRange={filters.dateRange}
            selectedAgentId={filters.agentId}
            onSelectAgent={(agentId) => updateFilters({ agentId })}
          />
        </div>
        <div className="min-w-0 lg:col-span-3">
          <KeyInsights dateRange={filters.dateRange} />
        </div>
      </div>

      {/* Row 3: Agent Performance Table + User Growth + Model & Token Usage */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-5">
          <AgentPerformanceTable
            filters={filters}
            onClearFilters={() => setFilters(DEFAULT_FILTERS)}
          />
        </div>
        <div className="min-w-0 lg:col-span-4">
          <UserGrowthChart />
        </div>
        <div className="min-w-0 lg:col-span-3">
          <ModelTokenUsage
            selectedModel={filters.model}
            onSelectModel={(model) => updateFilters({ model })}
          />
        </div>
      </div>

      {/* Row 4: Execution Status + Cost & Revenue + Top Usage Locations */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-4">
          <ExecutionStatusChart dateRange={filters.dateRange} />
        </div>
        <div className="min-w-0 lg:col-span-5">
          <CostRevenueChart />
        </div>
        <div className="min-w-0 lg:col-span-3">
          <UsageLocations />
        </div>
      </div>

      <ExportReport
        open={exportOpen}
        dateRange={filters.dateRange}
        onClose={() => setExportOpen(false)}
        onExported={() =>
          setToast('Downloaded demonstration analytics CSV report.')
        }
      />
    </DeveloperLayout>
  )
}
