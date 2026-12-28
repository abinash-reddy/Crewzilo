import { ArrowRight, Building2, Crown, Star, User, Users } from 'lucide-react'
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { DAILY_USER_ACTIVITY } from '@/features/users/data/mockUserManagementData'
import type { CustomerPlanType } from '@/features/users/types/userManagementTypes'

const SEGMENTS: {
  plan: CustomerPlanType
  users: string
  pct: string
  icon: typeof User
  cls: string
}[] = [
  {
    plan: 'Free',
    users: '2,837 users',
    pct: '58%',
    icon: User,
    cls: 'bg-emerald-50 text-forge-bright',
  },
  {
    plan: 'Starter',
    users: '721 users',
    pct: '15%',
    icon: Star,
    cls: 'bg-emerald-50 text-forge',
  },
  {
    plan: 'Pro',
    users: '355 users',
    pct: '7%',
    icon: Crown,
    cls: 'bg-amber-50 text-amber-600',
  },
  {
    plan: 'Enterprise',
    users: '392 users',
    pct: '8%',
    icon: Building2,
    cls: 'bg-emerald-50 text-forge-deep',
  },
]

const TOP_CUSTOMERS = [
  { name: 'NexTech Labs', ada: '56.16 ADA' },
  { name: 'Aurora AI Studio', ada: '50.00 ADA' },
  { name: 'CodeVerse Team', ada: '40.00 ADA' },
  { name: 'DataMind Inc.', ada: '32.00 ADA' },
  { name: 'AI Innovators', ada: '28.00 ADA' },
]

interface CustomerSegmentsAndActivityProps {
  onSelectSegment: (plan: CustomerPlanType) => void
  onViewAllCustomers: () => void
}

export function CustomerSegmentsAndActivity({
  onSelectSegment,
  onViewAllCustomers,
}: CustomerSegmentsAndActivityProps) {
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* Customer Segments */}
      <section
        aria-label="Customer Segments"
        className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card xl:col-span-5"
      >
        <div className="mb-3.5 flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
            <Users className="h-4 w-4" />
          </span>
          <h2 className="font-display text-base font-bold text-ink">
            Customer Segments
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-2">
          {SEGMENTS.map((seg) => {
            const Icon = seg.icon
            return (
              <button
                key={seg.plan}
                type="button"
                onClick={() => onSelectSegment(seg.plan)}
                className="flex flex-col items-center rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 text-center transition-all hover:border-emerald-200 hover:bg-emerald-50/40 cursor-pointer"
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${seg.cls}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <p className="mt-2 font-display text-xs font-bold text-ink">
                  {seg.plan}
                </p>
                <p className="text-xs text-slate-500">{seg.users}</p>
                <span className="mt-1 rounded-full bg-white px-2 py-0.5 text-xs font-bold text-forge-bright shadow-2xs">
                  {seg.pct}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Top Customers */}
      <section
        aria-label="Top Customers by Revenue"
        className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card xl:col-span-3"
      >
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-ink">
            Top Customers
          </h2>
          <button
            type="button"
            onClick={onViewAllCustomers}
            className="inline-flex items-center gap-1 text-xs font-semibold text-forge hover:underline cursor-pointer"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="space-y-2.5 text-xs">
          {TOP_CUSTOMERS.map((c) => (
            <div
              key={c.name}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/40 px-3 py-2"
            >
              <span className="truncate font-semibold text-ink">
                {c.name}
              </span>
              <span className="shrink-0 font-display font-bold text-forge">
                {c.ada}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* User Activity */}
      <section
        aria-label="User Activity Last 7 Days"
        className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card xl:col-span-4"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-ink">
            User Activity (7 Days)
          </h2>
          <span className="text-xs font-medium text-slate-400">Demo</span>
        </div>

        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={DAILY_USER_ACTIVITY}>
              <XAxis
                dataKey="day"
                tick={{ fontSize: 10, fill: '#7A819E' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 10, fill: '#7A819E' }}
                axisLine={false}
                tickLine={false}
                width={30}
              />
              <Tooltip
                contentStyle={{ fontSize: '11px', borderRadius: '10px' }}
              />
              <Bar
                dataKey="returning"
                name="Returning"
                fill="var(--chart-1)"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="newUsers"
                name="New Users"
                fill="var(--chart-3)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  )
}
