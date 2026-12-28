import {
  CreditCard,
  Database,
  KeyRound,
  Link2,
  Settings,
  Shield,
  SlidersHorizontal,
  User,
} from 'lucide-react'
import type { SettingsTabId } from '@/features/settings/types/settingsTypes'

interface SettingsTabsProps {
  activeTab: SettingsTabId
  onTabChange: (tab: SettingsTabId) => void
}

const TABS: { id: SettingsTabId; label: string; icon: typeof User }[] = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'account', label: 'Account', icon: Settings },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'preferences', label: 'Preferences', icon: SlidersHorizontal },
  { id: 'integrations', label: 'Integrations', icon: Link2 },
  { id: 'billing', label: 'Billing & Plan', icon: CreditCard },
  { id: 'api', label: 'API & Access', icon: KeyRound },
  { id: 'privacy', label: 'Data & Privacy', icon: Database },
]

export function SettingsTabs({ activeTab, onTabChange }: SettingsTabsProps) {
  return (
    <div className="overflow-x-auto pb-1">
      <div className="inline-flex min-w-full gap-2 rounded-2xl border border-line bg-white p-1.5 shadow-2xs sm:min-w-0">
        {TABS.map((tab) => {
          const Icon = tab.icon
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                active
                  ? 'bg-gradient-to-r from-forge to-forge-deep text-on-primary shadow-sm shadow-forge/25'
                  : 'text-slate-600 hover:bg-bg hover:text-ink'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
