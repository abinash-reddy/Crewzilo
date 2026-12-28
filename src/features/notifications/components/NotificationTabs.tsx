import {
  Activity,
  AlertTriangle,
  Bell,
  Layers,
  LayoutGrid,
  Megaphone,
  Settings,
} from 'lucide-react'
import type { NotificationTabId } from '@/features/notifications/types/notificationTypes'
import { cn } from '@/lib/utils'

const TABS: {
  id: NotificationTabId
  label: string
  icon: typeof LayoutGrid
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'inbox', label: 'All Notifications', icon: Bell },
  { id: 'activity', label: 'Activity Feed', icon: Activity },
  { id: 'alerts', label: 'Alerts', icon: AlertTriangle },
  { id: 'updates', label: 'System Updates', icon: Layers },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
  { id: 'preferences', label: 'Preferences', icon: Settings },
]

interface NotificationTabsProps {
  activeTab: NotificationTabId
  onTabChange: (tab: NotificationTabId) => void
}

export function NotificationTabs({
  activeTab,
  onTabChange,
}: NotificationTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Notifications Sections"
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
