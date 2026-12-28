import { brand } from '@/config/brand'
import { useMemo, useState } from 'react'
import { Blocks, Search } from 'lucide-react'
import { IntegrationDetailsModal } from '@/features/integrations/components/IntegrationDetailsModal'
import { useIntegrationsStore } from '@/features/integrations/store/useIntegrationsStore'
import type { IntegrationApp } from '@/features/integrations/types/integrationsTypes'
import { cn } from '@/lib/utils'

export function IntegrationGrid({
  showControls = false,
}: {
  showControls?: boolean
}) {
  const integrations = useIntegrationsStore((s) => s.integrations)
  const toggleIntegration = useIntegrationsStore((s) => s.toggleIntegration)

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'All' | 'Connected' | 'Available'>('All')
  const [selectedApp, setSelectedApp] = useState<IntegrationApp | null>(null)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return integrations.filter((item) => {
      const matchesQ =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      const matchesStatus =
        filter === 'All' ||
        (filter === 'Connected' && item.connected) ||
        (filter === 'Available' && !item.connected)
      return matchesQ && matchesStatus
    })
  }, [integrations, search, filter])

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex items-center justify-between gap-2 pb-1">
          <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink">
            <Blocks className="h-4 w-4 text-forge" />
            Integrations
          </span>
          <span className="text-xs font-medium text-slate-400">
            Demo states
          </span>
        </div>
        <p className="text-xs text-slate-500">
          Preview connecting {brand.name} with your favourite tools.
        </p>

        {showControls && (
          <div className="mt-3 flex flex-wrap gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search integrations..."
                className="h-8 w-full rounded-lg border border-slate-200 pl-8 pr-2 text-xs outline-none focus:border-forge"
              />
            </div>
            <select
              value={filter}
              onChange={(e) =>
                setFilter(
                  e.target.value as 'All' | 'Connected' | 'Available'
                )
              }
              aria-label="Filter integrations"
              className="h-8 rounded-lg border border-slate-200 px-2 text-xs"
            >
              <option value="All">All</option>
              <option value="Connected">Connected</option>
              <option value="Available">Available</option>
            </select>
          </div>
        )}

        <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/50 p-2.5"
            >
              <button
                type="button"
                onClick={() => setSelectedApp(item)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white font-display text-xs font-bold text-forge">
                  {item.name.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-display text-xs font-semibold text-ink hover:text-forge">
                    {item.name}
                  </p>
                  <p className="truncate text-xs text-slate-400">
                    {item.category}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => toggleIntegration(item.id)}
                className={cn(
                  'shrink-0 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer',
                  item.connected
                    ? 'border-emerald-200 bg-emerald-50 text-forge-bright hover:bg-emerald-100'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:text-forge'
                )}
              >
                {item.connected ? 'Connected' : 'Connect'}
              </button>
            </div>
          ))}
        </div>
      </div>

      <IntegrationDetailsModal
        integration={selectedApp}
        onClose={() => setSelectedApp(null)}
        onToggleConnect={toggleIntegration}
      />
    </div>
  )
}
