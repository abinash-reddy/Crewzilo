import {
  Activity,
  Layers,
  LayoutGrid,
  Mail,
  Settings,
  Shield,
  Users,
} from 'lucide-react'
import type { TeamTabId } from '@/features/team/types/teamTypes'
import { cn } from '@/lib/utils'

const TABS: { id: TeamTabId; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'members', label: 'Members', icon: Users },
  { id: 'invitations', label: 'Invitations', icon: Mail },
  { id: 'workspaces', label: 'Teams & Workspaces', icon: Layers },
  { id: 'roles', label: 'Roles & Permissions', icon: Shield },
  { id: 'activity', label: 'Collaboration Activity', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
]

interface TeamTabsProps {
  activeTab: TeamTabId
  onTabChange: (tab: TeamTabId) => void
}

export function TeamTabs({ activeTab, onTabChange }: TeamTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Team Management Sections"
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
