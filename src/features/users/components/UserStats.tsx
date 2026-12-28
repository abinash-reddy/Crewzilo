import { Crown, RefreshCw, User, UserPlus, Users } from 'lucide-react'
import { useUserManagementStore } from '@/features/users/store/useUserManagementStore'

export function UserStats() {
  const users = useUserManagementStore((s) => s.users)
  const isLive = useUserManagementStore((s) => s.mode === 'live')
  const liveTotal = useUserManagementStore((s) => s.liveTotal)
  const extraUsers = Math.max(0, users.length - 15)

  const cards = [
    {
      label: 'Total Users',
      value: isLive ? liveTotal.toLocaleString() : (4892 + extraUsers).toLocaleString(),
      sub: isLive
        ? `${users.filter((u) => u.status === 'Active').length} active · in your teams`
        : '+18% (30 days · Demo)',
      subColor: 'text-forge-bright',
      icon: User,
      iconBg: 'bg-emerald-50 text-forge',
    },
    {
      label: 'Active Customers',
      value: '312',
      sub: '+12% (Demo)',
      subColor: 'text-forge-bright',
      icon: Users,
      iconBg: 'bg-emerald-50 text-forge-deep',
    },
    {
      label: 'New Users',
      value: String(68 + extraUsers),
      sub: '+36% (Demo)',
      subColor: 'text-forge-bright',
      icon: UserPlus,
      iconBg: 'bg-emerald-50 text-forge',
    },
    {
      label: 'Paid Customers',
      value: '184',
      sub: '+23% (Demo)',
      subColor: 'text-forge-bright',
      icon: Crown,
      iconBg: 'bg-emerald-50 text-forge',
    },
    {
      label: 'Subscription ARPU',
      value: '1.50 ADA',
      sub: '+16% (Demo)',
      subColor: 'text-forge-bright',
      icon: RefreshCw,
      iconBg: 'bg-emerald-50 text-forge',
    },
    {
      label: 'Customer Retention',
      value: '97.2%',
      sub: '+1.8% (Demo)',
      subColor: 'text-forge-bright',
      icon: Users,
      iconBg: 'bg-emerald-50 text-forge-bright',
    },
  ]

  return (
    <section aria-label="User KPI Summary">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {card.label}
                  </p>
                  <p className="mt-1 font-display text-lg font-bold text-ink">
                    {card.value}
                  </p>
                  <p className={`mt-0.5 text-xs font-semibold ${card.subColor}`}>
                    {card.sub}
                  </p>
                </div>
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.iconBg}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
