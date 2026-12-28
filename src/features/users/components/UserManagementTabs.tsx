import {
  Activity,
  CreditCard,
  FileText,
  LayoutGrid,
  Settings,
  Shield,
  User,
  Users,
} from 'lucide-react'
import type { UserManagementTabId } from '@/features/users/types/userManagementTypes'
import { cn } from '@/lib/utils'

const TABS: {
  id: UserManagementTabId
  label: string
  icon: typeof LayoutGrid
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'users', label: 'Users', icon: User },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'subscriptions', label: 'Subscriptions', icon: CreditCard },
  { id: 'access-roles', label: 'Access & Roles', icon: Shield },
  { id: 'engagement', label: 'Engagement', icon: Activity },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
]

interface UserManagementTabsProps {
  activeTab: UserManagementTabId
  onTabChange: (tab: UserManagementTabId) => void
}

export function UserManagementTabs({
  activeTab,
  onTabChange,
}: UserManagementTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="User Management Sections"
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
              'inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all cursor-pointer',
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
