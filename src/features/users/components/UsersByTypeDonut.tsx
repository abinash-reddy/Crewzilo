import { Users } from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { USERS_BY_TYPE_DONUT } from '@/features/users/data/mockUserManagementData'

export function UsersByTypeDonut() {
  return (
    <section
      aria-label="Users by Type"
      className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
            <Users className="h-4 w-4" />
          </span>
          <h2 className="font-display text-base font-bold text-ink">
            Users by Type
          </h2>
        </div>
        <span className="text-xs font-medium text-slate-400">Demo</span>
      </div>

      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <div className="relative h-40 w-40 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={USERS_BY_TYPE_DONUT}
                dataKey="pct"
                nameKey="name"
                innerRadius={48}
                outerRadius={68}
                paddingAngle={2}
                strokeWidth={0}
              >
                {USERS_BY_TYPE_DONUT.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value: unknown) => `${value}%`}
                contentStyle={{
                  fontSize: '11px',
                  borderRadius: '10px',
                  borderColor: 'var(--border)',
                }}
              />
            </PieChart>
          </ResponsiveContainer>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-display text-base font-bold text-ink">
              4,892
            </span>
            <span className="text-xs text-slate-400">Total Users</span>
          </div>
        </div>

        <div className="w-full flex-1 space-y-2 text-xs">
          {USERS_BY_TYPE_DONUT.map((item) => (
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
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">{item.pct}%</span>
                <span className="font-display font-bold text-ink">
                  {item.count}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
