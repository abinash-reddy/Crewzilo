import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  Code2,
  Database,
  FileSearch,
  Headphones,
  Search,
} from 'lucide-react'
import { AGENT_PERFORMANCE_DATA } from '@/features/analytics/data/mockAnalyticsData'
import type {
  AgentPerformanceRow,
  AnalyticsFilterState,
} from '@/features/analytics/types/analyticsTypes'
import { cn } from '@/lib/utils'

function PerfAgentIcon({
  iconName,
  gradient,
}: {
  iconName: AgentPerformanceRow['iconName']
  gradient: string
}) {
  const Icon =
    iconName === 'code'
      ? Code2
      : iconName === 'file-search'
        ? FileSearch
        : iconName === 'bar-chart'
          ? BarChart3
          : iconName === 'headphones'
            ? Headphones
            : Database

  return (
    <span
      className={cn(
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-white shadow-2xs',
        gradient
      )}
    >
      <Icon className="h-4 w-4" />
    </span>
  )
}

export function AgentPerformanceTable({
  filters,
  onClearFilters,
}: {
  filters: AnalyticsFilterState
  onClearFilters: () => void
}) {
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<
    'executions' | 'successRatePct' | 'avgResponseSec'
  >('executions')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = AGENT_PERFORMANCE_DATA.filter((row) => {
      const matchesAgent =
        filters.agentId === 'All' || row.id === filters.agentId
      const matchesModel =
        filters.model === 'All' || row.model === filters.model
      const matchesCategory =
        filters.category === 'All' || row.category === filters.category
      const matchesPricing =
        filters.pricing === 'All' || row.pricing === filters.pricing
      const matchesQuery =
        !q ||
        row.name.toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q)
      return (
        matchesAgent &&
        matchesModel &&
        matchesCategory &&
        matchesPricing &&
        matchesQuery
      )
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'avgResponseSec') {
        return a.avgResponseSec - b.avgResponseSec
      }
      return b[sortBy] - a[sortBy]
    })
  }, [filters, search, sortBy])

  return (
    <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-display text-base font-bold text-ink">
          Agent Performance
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              aria-label="Search agent performance"
              className="h-8 w-32 rounded-lg border border-slate-200 bg-white pl-8 pr-2 text-xs outline-none focus:border-forge"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(
                e.target.value as
                  | 'executions'
                  | 'successRatePct'
                  | 'avgResponseSec'
              )
            }
            aria-label="Sort agent performance"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 outline-none focus:border-forge cursor-pointer"
          >
            <option value="executions">Sort: Executions</option>
            <option value="successRatePct">Sort: Success Rate</option>
            <option value="avgResponseSec">Sort: Response Time</option>
          </select>

          <Link
            to="/marketplace"
            className="inline-flex items-center gap-1 text-xs font-semibold text-forge hover:underline"
          >
            View All Agents
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
          <p>No agents match your current filters.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('')
              onClearFilters()
            }}
            className="mt-2 font-semibold text-forge hover:underline cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <th className="pb-2.5 pr-3">Agent</th>
                <th className="pb-2.5 pr-3">Executions</th>
                <th className="pb-2.5 pr-3">Success Rate</th>
                <th className="pb-2.5 pr-3">Avg. Time</th>
                <th className="pb-2.5 pr-3">Cost (ADA)</th>
                <th className="pb-2.5 text-right">Trend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/60">
                  <td className="py-2.5 pr-3">
                    <Link
                      to={`/agents/${row.id}`}
                      className="flex items-center gap-2.5 font-display text-sm font-semibold text-ink hover:text-forge"
                    >
                      <PerfAgentIcon
                        iconName={row.iconName}
                        gradient={row.iconGradient}
                      />
                      <span>{row.name}</span>
                    </Link>
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-slate-700">
                    {row.executionsLabel}
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-slate-700">
                    {row.successRatePct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600">
                    {row.avgResponseSec.toFixed(1)} s
                  </td>
                  <td className="py-2.5 pr-3 font-semibold text-ink">
                    {row.costAda} ADA
                  </td>
                  <td className="py-2.5 text-right font-semibold text-forge-bright">
                    ↑ +{row.trendPct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
