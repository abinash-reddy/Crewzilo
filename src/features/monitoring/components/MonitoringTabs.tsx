import {
  AlertTriangle,
  BarChart3,
  FileText,
  HeartPulse,
  Layers,
  LayoutGrid,
  Radio,
} from 'lucide-react'
import type { MonitoringTabId } from '@/features/monitoring/types/monitoringTypes'
import { cn } from '@/lib/utils'

const TABS: { id: MonitoringTabId; label: string; icon: typeof LayoutGrid }[] =
  [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'live', label: 'Live Executions', icon: Radio },
    { id: 'logs', label: 'Execution Logs', icon: FileText },
    { id: 'performance', label: 'Performance', icon: BarChart3 },
    { id: 'alerts', label: 'Errors & Alerts', icon: AlertTriangle },
    { id: 'usage', label: 'Usage Analytics', icon: Layers },
    { id: 'health', label: 'Agent Health', icon: HeartPulse },
  ]

interface MonitoringTabsProps {
  activeTab: MonitoringTabId
  onTabChange: (tab: MonitoringTabId) => void
}

export function MonitoringTabs({
  activeTab,
  onTabChange,
}: MonitoringTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Monitoring Sections"
      className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/85 bg-white p-2 shadow-card"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon
        const active = activeTab === tab.id
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onTabChange(tab.id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer',
              active
                ? 'bg-gradient-to-r from-forge to-forge-deep text-on-primary shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-ink'
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{tab.label}</span>
          </button>
        )
      })}
    </div>
  )
}
