import { Bell } from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { NOTIFICATIONS_BY_CATEGORY } from '@/features/notifications/data/mockNotificationsData'

export function NotificationCategoryChart() {
  return (
    <section
      aria-label="Notifications by Category"
      className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
            <Bell className="h-4 w-4" />
          </span>
          <h2 className="font-display text-base font-bold text-ink">
            Notifications by Category
          </h2>
        </div>
        <span className="text-xs font-medium text-slate-400">Demo</span>
      </div>

      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <div className="relative h-40 w-40 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={NOTIFICATIONS_BY_CATEGORY}
                dataKey="pct"
                nameKey="name"
                innerRadius={48}
                outerRadius={68}
                paddingAngle={2}
                strokeWidth={0}
              >
                {NOTIFICATIONS_BY_CATEGORY.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value: unknown) => `${value}%`}
                contentStyle={{ fontSize: '11px', borderRadius: '10px' }}
              />
            </PieChart>
          </ResponsiveContainer>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-display text-base font-bold text-ink">
              1,248
            </span>
            <span className="text-xs text-slate-400">Total</span>
          </div>
        </div>

        <div className="w-full flex-1 space-y-1.5 text-xs">
          {NOTIFICATIONS_BY_CATEGORY.map((item) => (
            <div
              key={item.name}
              className="flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2 text-slate-600">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                {item.name}
              </span>
              <span className="font-display font-bold text-ink">
                {item.pct}%
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
