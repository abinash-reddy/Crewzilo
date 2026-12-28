import {
  Calendar,
  Code2,
  Coins,
  Crown,
  Layers,
  ShieldCheck,
} from 'lucide-react'
import { useSettingsStore } from '@/features/settings/store/useSettingsStore'

export function AccountStats() {
  const { account, currentPlan, security } = useSettingsStore()

  const planLabel =
    currentPlan === 'free'
      ? 'Free'
      : currentPlan === 'starter'
        ? 'Starter'
        : currentPlan === 'pro'
          ? 'Pro'
          : 'Enterprise'

  const cards = [
    {
      label: 'Member Since (Demo)',
      value: account.createdAt,
      sub: '2+ Months',
      subCls: 'bg-emerald-50 text-forge-bright',
      icon: Calendar,
      iconCls: 'bg-mint text-forge',
    },
    {
      label: 'Agents Published (Demo)',
      value: '8',
      sub: '+2 this month',
      subCls: 'text-forge-bright',
      icon: Layers,
      iconCls: 'bg-mint text-forge',
    },
    {
      label: 'Total Executions (Demo)',
      value: '48.2K',
      sub: '+28% (30d)',
      subCls: 'text-forge-bright',
      icon: Code2,
      iconCls: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Total Earnings (Demo)',
      value: '468.00 ADA',
      sub: '+21% (30d)',
      subCls: 'text-forge-bright',
      icon: Coins,
      iconCls: 'bg-mint text-forge',
    },
    {
      label: 'Subscription Plan (Demo)',
      value: planLabel,
      sub: 'Active',
      subCls: 'bg-emerald-50 text-forge-bright',
      icon: Crown,
      iconCls: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Account Security (Demo)',
      value: security.twoFactorEnabled ? 'Strong' : 'Standard',
      sub: security.twoFactorEnabled ? '2FA Enabled' : '2FA Off',
      subCls: security.twoFactorEnabled
        ? 'bg-emerald-50 text-forge-bright'
        : 'bg-amber-50 text-amber-700',
      icon: ShieldCheck,
      iconCls: 'bg-mint text-forge',
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => {
        const Icon = card.icon
        const isPill = card.subCls.includes('bg-')
        return (
          <div
            key={card.label}
            className="rounded-2xl border border-line bg-white p-4 shadow-xs transition-all hover:border-forge/30"
          >
            <div className="flex items-start justify-between gap-2">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.iconCls}`}
              >
                <Icon className="h-4 w-4" />
              </span>
              {isPill ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${card.subCls}`}
                >
                  {card.sub}
                </span>
              ) : (
                <span className={`text-xs font-semibold ${card.subCls}`}>
                  ↑ {card.sub}
                </span>
              )}
            </div>
            <p className="mt-3 text-xs font-medium text-slate-500">{card.label}</p>
            <p className="mt-0.5 font-display text-lg font-bold text-ink">
              {card.value}
            </p>
          </div>
        )
      })}
    </div>
  )
}
