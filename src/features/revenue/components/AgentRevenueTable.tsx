import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpDown,
  BarChart3,
  Code2,
  Database,
  Download,
  FileSearch,
  Headphones,
  Search,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AGENT_REVENUE_RECORDS } from '@/features/revenue/data/revenueMockData'
import type { AgentRevenueRecord } from '@/features/revenue/types/revenueTypes'
import {
  buildRevenueCsv,
  downloadCsvFile,
} from '@/features/revenue/utils/revenueCalculations'
import { cn } from '@/lib/utils'

function RevenueAgentIcon({
  iconName,
  gradient,
}: {
  iconName: AgentRevenueRecord['iconName']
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

interface AgentRevenueTableProps {
  selectedAgentId: string | null
  onClearAgentFilter: () => void
}

export function AgentRevenueTable({
  selectedAgentId,
  onClearAgentFilter,
}: AgentRevenueTableProps) {
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('All')
  const [sortBy, setSortBy] = useState<'earnings' | 'executions'>('earnings')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = AGENT_REVENUE_RECORDS.filter((r) => {
      const matchesSelected = !selectedAgentId || r.id === selectedAgentId
      const matchesSearch =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      const matchesCategory =
        categoryFilter === 'All' || r.category === categoryFilter
      return matchesSelected && matchesSearch && matchesCategory
    })

    return [...list].sort((a, b) =>
      sortBy === 'earnings'
        ? b.earningsAda - a.earningsAda
        : b.executions - a.executions
    )
  }, [selectedAgentId, search, categoryFilter, sortBy])

  const handleExportCsv = () => {
    const csv = buildRevenueCsv(filtered)
    downloadCsvFile('agentforge-revenue-demo.csv', csv)
  }

  return (
    <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-base font-bold text-ink">
            My Agents Revenue
          </h2>
          {selectedAgentId && (
            <button
              type="button"
              onClick={onClearAgentFilter}
              className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-forge cursor-pointer"
            >
              Clear Filter ×
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search agents..."
              aria-label="Search revenue table"
              className="h-8 w-36 rounded-lg border border-slate-200 bg-white pl-8 pr-2 text-xs outline-none focus:border-forge"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 outline-none focus:border-forge cursor-pointer"
          >
            <option value="All">All Categories</option>
            <option value="Coding">Coding</option>
            <option value="Research">Research</option>
            <option value="Business">Business</option>
            <option value="Finance">Finance</option>
          </select>

          <button
            type="button"
            onClick={() =>
              setSortBy((prev) =>
                prev === 'earnings' ? 'executions' : 'earnings'
              )
            }
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-emerald-200 hover:text-forge cursor-pointer"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            <span>{sortBy === 'earnings' ? 'Earnings' : 'Executions'}</span>
          </button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="h-8 px-2.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
          No matching agents found.
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <th className="pb-2.5 pr-3">Agent</th>
                <th className="pb-2.5 pr-3">Executions</th>
                <th className="pb-2.5 pr-3">Users</th>
                <th className="pb-2.5 pr-3">Earnings (ADA)</th>
                <th className="pb-2.5 pr-3">Growth</th>
                <th className="pb-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/60">
                  <td className="py-3 pr-3">
                    <Link
                      to={`/agents/${row.id}`}
                      className="flex items-center gap-2.5 font-display text-sm font-semibold text-ink hover:text-forge"
                    >
                      <RevenueAgentIcon
                        iconName={row.iconName}
                        gradient={row.iconGradient}
                      />
                      <span>{row.name}</span>
                    </Link>
                  </td>
                  <td className="py-3 pr-3 font-medium text-slate-700">
                    {row.executionsLabel}
                  </td>
                  <td className="py-3 pr-3 font-medium text-slate-700">
                    {row.usersLabel}
                  </td>
                  <td className="py-3 pr-3 font-bold text-ink">
                    {row.earningsAda.toFixed(2)} ADA
                  </td>
                  <td className="py-3 pr-3 font-semibold text-forge-bright">
                    ↑ +{row.growthPct}%
                  </td>
                  <td className="py-3 text-right">
                    <Link
                      to={`/agents/${row.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-ink hover:border-emerald-200 hover:text-forge"
                    >
                      Details
                      <ArrowRight className="h-3 w-3" />
                    </Link>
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
