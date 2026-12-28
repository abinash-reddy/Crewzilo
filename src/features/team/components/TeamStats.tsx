import { Box, Layers, Mail, User, Users } from 'lucide-react'
import { useTeamStore } from '@/features/team/store/useTeamStore'

export function TeamStats() {
  const members = useTeamStore((s) => s.members)
  const invitations = useTeamStore((s) => s.invitations)
  const workspaces = useTeamStore((s) => s.workspaces)

  const pendingCount = invitations.filter((i) => i.status === 'Pending').length
  const activeCount = members.filter((m) => m.status === 'Active').length
  const sharedCount = workspaces.reduce(
    (sum, w) => sum + w.sharedAgents.length + w.sharedWorkflows.length,
    0
  )

  const cards = [
    {
      label: 'Team Members',
      value: String(members.length),
      sub: '+33% (30 days · Demo)',
      subColor: 'text-forge-bright',
      icon: Users,
      iconBg: 'bg-emerald-50 text-forge',
    },
    {
      label: 'Active Collaborators',
      value: String(Math.min(8, activeCount)),
      sub: '+14% (Demo)',
      subColor: 'text-forge-bright',
      icon: User,
      iconBg: 'bg-emerald-50 text-forge-deep',
    },
    {
      label: 'Pending Invitations',
      value: String(pendingCount),
      sub: 'Awaiting response',
      subColor: 'text-amber-600',
      icon: Mail,
      iconBg: 'bg-emerald-50 text-forge',
    },
    {
      label: 'Teams & Workspaces',
      value: String(workspaces.length),
      sub: '+1 new (Demo)',
      subColor: 'text-forge-bright',
      icon: Layers,
      iconBg: 'bg-emerald-50 text-forge',
    },
    {
      label: 'Shared Agents & Workflows',
      value: String(sharedCount),
      sub: '+29% (Demo)',
      subColor: 'text-forge-bright',
      icon: Box,
      iconBg: 'bg-emerald-50 text-forge',
    },
  ]

  return (
    <section aria-label="Team KPI Summary">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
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
