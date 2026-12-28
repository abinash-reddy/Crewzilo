import {
  ChevronRight,
  Download,
  KeyRound,
  Link2,
  Lock,
  ShieldCheck,
  UserCog,
  Zap,
} from 'lucide-react'
import type { SettingsTabId } from '@/features/settings/types/settingsTypes'

interface QuickActionsPanelProps {
  twoFactorEnabled: boolean
  onNavigateTab: (tab: SettingsTabId) => void
  onOpenPasswordModal: () => void
}

export function QuickActionsPanel({
  twoFactorEnabled,
  onNavigateTab,
  onOpenPasswordModal,
}: QuickActionsPanelProps) {
  const actions = [
    {
      label: 'Edit Public Profile',
      icon: UserCog,
      onClick: () => onNavigateTab('profile'),
    },
    {
      label: 'Change Password',
      icon: Lock,
      onClick: onOpenPasswordModal,
    },
    {
      label: 'Manage 2FA',
      icon: ShieldCheck,
      badge: twoFactorEnabled ? 'On' : 'Off',
      onClick: () => onNavigateTab('security'),
    },
    {
      label: 'Manage API Keys',
      icon: KeyRound,
      onClick: () => onNavigateTab('api'),
    },
    {
      label: 'Download My Data',
      icon: Download,
      onClick: () => onNavigateTab('privacy'),
    },
    {
      label: 'Manage Integrations',
      icon: Link2,
      onClick: () => onNavigateTab('integrations'),
    },
  ]

  return (
    <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
      <div className="mb-3 flex items-center gap-2">
        <Zap className="h-4 w-4 text-forge" />
        <h3 className="font-display text-base font-bold text-ink">Quick Actions</h3>
      </div>

      <div className="divide-y divide-line">
        {actions.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="flex w-full items-center justify-between py-2.5 text-left text-xs font-medium text-ink transition-colors hover:text-forge"
            >
              <span className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-bg text-forge">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                {item.label}
              </span>
              <span className="flex items-center gap-2">
                {item.badge && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      item.badge === 'On'
                        ? 'bg-emerald-50 text-forge-bright'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
