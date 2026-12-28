import {
  BrainCircuit,
  Blocks,
  Code2,
  KeyRound,
  Layers,
  LayoutGrid,
  Webhook,
} from 'lucide-react'
import type { APICenterTab } from '@/features/integrations/types/integrationsTypes'
import { cn } from '@/lib/utils'

const TABS: { id: APICenterTab; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'providers', label: 'AI Providers', icon: BrainCircuit },
  { id: 'keys', label: 'API Keys', icon: KeyRound },
  { id: 'endpoints', label: 'Endpoints', icon: Code2 },
  { id: 'webhooks', label: 'Webhooks', icon: Webhook },
  { id: 'sdks', label: 'SDKs', icon: Layers },
  { id: 'integrations', label: 'Integrations', icon: Blocks },
]

export function APITabs({
  activeTab,
  onTabChange,
}: {
  activeTab: APICenterTab
  onTabChange: (tab: APICenterTab) => void
}) {
  return (
    <div
      role="tablist"
      aria-label="API and Integrations sections"
      className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/85 bg-white p-1.5 shadow-card"
    >
      {TABS.map((t) => {
        const Icon = t.icon
        const active = activeTab === t.id
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onTabChange(t.id)}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer',
              active
                ? 'bg-gradient-to-r from-forge to-forge-deep text-on-primary shadow-[0_6px_16px_-4px_rgba(48,67,230,0.5)]'
                : 'text-slate-600 hover:bg-slate-50 hover:text-ink'
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{t.label}</span>
          </button>
        )
      })}
    </div>
  )
}
