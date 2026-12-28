import { useMemo, useState } from 'react'
import {
  BarChart3,
  Bot,
  Coins,
  Play,
  Webhook,
  Workflow,
  Zap,
} from 'lucide-react'
import { EndpointDetails } from '@/features/integrations/components/EndpointDetails'
import { MOCK_ENDPOINTS } from '@/features/integrations/data/mockEndpointData'
import type { EndpointCategory } from '@/features/integrations/types/integrationsTypes'
import { cn } from '@/lib/utils'

const CATEGORIES: { label: EndpointCategory; icon: typeof Bot }[] = [
  { label: 'Agents', icon: Bot },
  { label: 'Executions', icon: Play },
  { label: 'Workflows', icon: Workflow },
  { label: 'Analytics', icon: BarChart3 },
  { label: 'Payments (C402)', icon: Coins },
  { label: 'Webhooks', icon: Webhook },
]

export function APIEndpointExplorer() {
  const [selectedCategory, setSelectedCategory] =
    useState<EndpointCategory>('Agents')
  const [selectedEndpointId, setSelectedEndpointId] = useState(
    MOCK_ENDPOINTS[0].id
  )

  const categoryEndpoints = useMemo(
    () => MOCK_ENDPOINTS.filter((e) => e.category === selectedCategory),
    [selectedCategory]
  )

  const activeEndpoint =
    categoryEndpoints.find((e) => e.id === selectedEndpointId) ??
    categoryEndpoints[0] ??
    MOCK_ENDPOINTS[0]

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink">
            <Zap className="h-4 w-4 text-forge" />
            API Endpoint Explorer
          </span>

          <div className="flex flex-wrap gap-1.5">
            {categoryEndpoints.map((ep) => (
              <button
                key={ep.id}
                type="button"
                onClick={() => setSelectedEndpointId(ep.id)}
                className={cn(
                  'rounded-lg border px-2 py-1 font-mono text-xs font-bold transition-colors cursor-pointer',
                  activeEndpoint.id === ep.id
                    ? 'border-forge bg-emerald-50 text-forge'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-200'
                )}
              >
                {ep.method} {ep.path.replace('/api/v1', '')}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-3.5 md:grid-cols-12">
          {/* Left Panel: Categories */}
          <div className="space-y-1 md:col-span-4">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon
              const active = selectedCategory === cat.label
              return (
                <button
                  key={cat.label}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.label)
                    const first = MOCK_ENDPOINTS.find(
                      (e) => e.category === cat.label
                    )
                    if (first) setSelectedEndpointId(first.id)
                  }}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer',
                    active
                      ? 'bg-emerald-50 font-semibold text-forge'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-ink'
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{cat.label}</span>
                </button>
              )
            })}
          </div>

          {/* Right Panel: Selected Endpoint Details */}
          <div className="min-w-0 md:col-span-8">
            <EndpointDetails endpoint={activeEndpoint} />
          </div>
        </div>
      </div>
    </div>
  )
}
