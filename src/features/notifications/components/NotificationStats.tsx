import {
  Activity,
  AlertTriangle,
  Bell,
  Calendar,
  Info,
  Zap,
} from 'lucide-react'
import { useNotificationsStore } from '@/features/notifications/store/useNotificationsStore'

export function NotificationStats() {
  const notifications = useNotificationsStore((s) => s.notifications)
  const alerts = useNotificationsStore((s) => s.alerts)
  const updates = useNotificationsStore((s) => s.updates)

  const unreadCount = notifications.filter((n) => !n.read && !n.archived).length
  const highPriorityCount = alerts.filter(
    (a) =>
      (a.severity === 'Critical' || a.severity === 'High') &&
      a.status !== 'Resolved'
  ).length

  const cards = [
    {
      label: 'Total Notifications',
      value: (1241 + notifications.length).toLocaleString(),
      sub: '+18% (30 days · Demo)',
      subColor: 'text-forge-bright',
      icon: Bell,
      iconBg: 'bg-emerald-50 text-forge',
    },
    {
      label: 'Unread',
      value: String(unreadCount),
      sub: unreadCount > 0 ? 'Action needed (Demo)' : 'All caught up',
      subColor: unreadCount > 0 ? 'text-rose-500' : 'text-forge-bright',
      icon: Zap,
      iconBg: 'bg-emerald-50 text-forge-deep',
    },
    {
      label: 'High Priority',
      value: String(highPriorityCount),
      sub: '+1 (Demo)',
      subColor: 'text-rose-500',
      icon: AlertTriangle,
      iconBg: 'bg-rose-50 text-rose-500',
    },
    {
      label: 'System Updates',
      value: String(updates.length + 9),
      sub: '+20% (Demo)',
      subColor: 'text-forge-bright',
      icon: Info,
      iconBg: 'bg-emerald-50 text-forge',
    },
    {
      label: 'Total Activities',
      value: '3,842',
      sub: '+26% (Demo)',
      subColor: 'text-forge-bright',
      icon: Activity,
      iconBg: 'bg-emerald-50 text-forge',
    },
    {
      label: "Today's Events",
      value: '37',
      sub: '+12% (Demo)',
      subColor: 'text-forge-bright',
      icon: Calendar,
      iconBg: 'bg-emerald-50 text-forge',
    },
  ]

  return (
    <section aria-label="Notification KPI Summary">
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
