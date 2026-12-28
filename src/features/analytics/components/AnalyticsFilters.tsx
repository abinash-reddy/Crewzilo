import { AGENT_PERFORMANCE_DATA, MODEL_USAGE_BREAKDOWN } from '@/features/analytics/data/mockAnalyticsData'
import type {
  AnalyticsDateRange,
  AnalyticsFilterState,
} from '@/features/analytics/types/analyticsTypes'

interface AnalyticsFiltersProps {
  open: boolean
  filters: AnalyticsFilterState
  onChange: (patch: Partial<AnalyticsFilterState>) => void
  onClear: () => void
}

export function AnalyticsFilters({
  open,
  filters,
  onChange,
  onClear,
}: AnalyticsFiltersProps) {
  if (!open) return null

  return (
    <div className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <span className="font-display text-xs font-bold uppercase tracking-wider text-slate-700">
          Advanced Analytics Filters
        </span>
        <button
          type="button"
          onClick={onClear}
          className="text-xs font-semibold text-forge hover:underline cursor-pointer"
        >
          Clear Filters
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-500">
            Agent
          </label>
          <select
            value={filters.agentId}
            onChange={(e) => onChange({ agentId: e.target.value })}
            className="mt-1 h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"
          >
            <option value="All">All Agents</option>
            {AGENT_PERFORMANCE_DATA.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-500">
            Model
          </label>
          <select
            value={filters.model}
            onChange={(e) => onChange({ model: e.target.value })}
            className="mt-1 h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"
          >
            <option value="All">All Models</option>
            {MODEL_USAGE_BREAKDOWN.map((m) => (
              <option key={m.model} value={m.model}>
                {m.model}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-500">
            Status
          </label>
          <select
            value={filters.status}
            onChange={(e) =>
              onChange({
                status: e.target.value as AnalyticsFilterState['status'],
              })
            }
            className="mt-1 h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"
          >
            <option value="All">All Statuses</option>
            <option value="Successful">Successful</option>
            <option value="Failed">Failed</option>
            <option value="Pending">Pending</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-500">
            Date Range
          </label>
          <select
            value={filters.dateRange}
            onChange={(e) =>
              onChange({ dateRange: e.target.value as AnalyticsDateRange })
            }
            className="mt-1 h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"
          >
            <option value="7D">Last 7 Days</option>
            <option value="30D">Last 30 Days</option>
            <option value="90D">Last 90 Days</option>
            <option value="1Y">Last Year</option>
            <option value="custom">Custom Range</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-500">
            Category
          </label>
          <select
            value={filters.category}
            onChange={(e) => onChange({ category: e.target.value })}
            className="mt-1 h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"
          >
            <option value="All">All Categories</option>
            <option value="Coding">Coding</option>
            <option value="Research">Research</option>
            <option value="Business">Business</option>
            <option value="Finance">Finance</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-500">
            Pricing Type
          </label>
          <select
            value={filters.pricing}
            onChange={(e) =>
              onChange({
                pricing: e.target.value as AnalyticsFilterState['pricing'],
              })
            }
            className="mt-1 h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"
          >
            <option value="All">All Pricing</option>
            <option value="Pay per use (C402)">Pay per use (C402)</option>
            <option value="Free">Free</option>
          </select>
        </div>
      </div>
    </div>
  )
}
