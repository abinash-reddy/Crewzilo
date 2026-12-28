import {
  Clock,
  LayoutGrid,
  PlayCircle,
  Settings,
  Star,
  Tag,
} from 'lucide-react'
import { type AgentDetailTab } from '@/data/mockAgentDetails'
import { cn } from '@/lib/utils'

interface AgentTabsProps {
  activeTab: AgentDetailTab
  onTabChange: (tab: AgentDetailTab) => void
  reviewCountLabel: string
}

export function AgentTabs({
  activeTab,
  onTabChange,
  reviewCountLabel,
}: AgentTabsProps) {
  const tabs: { id: AgentDetailTab; label: string; icon: typeof LayoutGrid }[] =
    [
      { id: 'overview', label: 'Overview', icon: LayoutGrid },
      { id: 'capabilities', label: 'Capabilities', icon: Settings },
      { id: 'how-it-works', label: 'How It Works', icon: PlayCircle },
      { id: 'pricing', label: 'Pricing', icon: Tag },
      {
        id: 'reviews',
        label: `Reviews (${reviewCountLabel})`,
        icon: Star,
      },
      { id: 'updates', label: 'Updates', icon: Clock },
    ]

  return (
    <div
      role="tablist"
      aria-label="Agent details sections"
      className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/85 bg-white p-1.5 shadow-card"
    >
      {tabs.map((tab) => {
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
              'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-medium transition-all cursor-pointer sm:text-[13px] xl:px-3.5',
              active
                ? 'bg-gradient-to-r from-forge to-forge text-on-primary shadow-[0_6px_18px_-4px_rgba(48,67,230,0.5)]'
                : 'text-slate-600 hover:bg-slate-50 hover:text-ink'
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{tab.label}</span>
          </button>
        )
      })}
    </div>
  )
}
