import { useMemo, useState } from 'react'
import {
  Activity,
  Bot,
  FolderKanban,
  GitBranch,
  MessageSquare,
  Rocket,
  Search,
  Share2,
  Shield,
  UserPlus,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useTeamStore } from '@/features/team/store/useTeamStore'
import type { TeamActivityRecord, TeamActivityType } from '@/features/team/types/teamTypes'

interface TeamActivityPanelProps {
  compact?: boolean
  onViewAll?: () => void
}

function getActivityVisual(type: TeamActivityType) {
  switch (type) {
    case 'Agent created':
      return { icon: <Bot className="h-3.5 w-3.5" />, cls: 'bg-mint text-forge' }
    case 'Agent shared':
      return { icon: <Share2 className="h-3.5 w-3.5" />, cls: 'bg-emerald-50 text-forge-bright' }
    case 'Workflow edited':
    case 'Workflow shared':
      return { icon: <GitBranch className="h-3.5 w-3.5" />, cls: 'bg-sky-50 text-sky-600' }
    case 'Member invited':
    case 'Member joined':
      return { icon: <UserPlus className="h-3.5 w-3.5" />, cls: 'bg-emerald-50 text-forge' }
    case 'Role changed':
      return { icon: <Shield className="h-3.5 w-3.5" />, cls: 'bg-amber-50 text-amber-600' }
    case 'Deployment completed':
      return { icon: <Rocket className="h-3.5 w-3.5" />, cls: 'bg-emerald-50 text-emerald-600' }
    case 'Workspace created':
      return { icon: <FolderKanban className="h-3.5 w-3.5" />, cls: 'bg-emerald-50 text-emerald-600' }
    case 'Comment added':
    default:
      return { icon: <MessageSquare className="h-3.5 w-3.5" />, cls: 'bg-slate-100 text-slate-600' }
  }
}

export function TeamActivityPanel({ compact = false, onViewAll }: TeamActivityPanelProps) {
  const { activities, members, workspaces } = useTeamStore()

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('All')
  const [memberFilter, setMemberFilter] = useState('All')
  const [workspaceFilter, setWorkspaceFilter] = useState('All')
  const [selectedEvent, setSelectedEvent] = useState<TeamActivityRecord | null>(null)

  const activityTypes = useMemo(
    () => Array.from(new Set(activities.map((a) => a.type))),
    [activities]
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return activities.filter((item) => {
      if (typeFilter !== 'All' && item.type !== typeFilter) return false
      if (memberFilter !== 'All' && item.actor !== memberFilter) return false
      if (workspaceFilter !== 'All' && item.workspace !== workspaceFilter) return false
      if (!q) return true
      return (
        item.actor.toLowerCase().includes(q) ||
        item.target.toLowerCase().includes(q) ||
        item.details.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q)
      )
    })
  }, [activities, search, typeFilter, memberFilter, workspaceFilter])

  if (compact) {
    const preview = activities.slice(0, 4)
    return (
      <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-forge" />
            <h3 className="font-display text-base font-bold text-ink">Team Activity</h3>
          </div>
          {onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="text-xs font-semibold text-forge hover:underline"
            >
              View All →
            </button>
          )}
        </div>

        <div className="relative space-y-4 pl-6">
          <div className="absolute top-2 bottom-2 left-[11px] w-px bg-line" />
          {preview.map((item) => {
            const vis = getActivityVisual(item.type)
            return (
              <div
                key={item.id}
                onClick={() => setSelectedEvent(item)}
                className="relative flex cursor-pointer items-start justify-between gap-3 rounded-xl p-1.5 transition-colors hover:bg-bg"
              >
                <span
                  className={`absolute -left-6 flex h-6 w-6 items-center justify-center rounded-full ring-2 ring-white ${vis.cls}`}
                >
                  {vis.icon}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink">
                    {item.target}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {item.details}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-slate-400">{item.timestamp}</span>
              </div>
            )
          })}
        </div>

        {selectedEvent && (
          <EventDetailsDrawer event={selectedEvent} onClose={() => setSelectedEvent(null)} />
        )}
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">
            Collaboration Activity
          </h2>
          <p className="text-sm text-slate-500">
            Simulated timeline of agent sharing, workflow edits, deployments, and team updates.
          </p>
        </div>
        <Badge variant="slate" className="border border-line bg-bg text-slate-600">
          {filtered.length} Events (Demo)
        </Badge>
      </div>

      {/* Filters */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events, actors..."
            className="h-9 w-full rounded-xl border border-line bg-bg pr-3 pl-8 text-xs outline-none focus:border-forge"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-9 rounded-xl border border-line bg-bg px-3 text-xs text-ink outline-none focus:border-forge"
        >
          <option value="All">All Event Types</option>
          {activityTypes.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          value={memberFilter}
          onChange={(e) => setMemberFilter(e.target.value)}
          className="h-9 rounded-xl border border-line bg-bg px-3 text-xs text-ink outline-none focus:border-forge"
        >
          <option value="All">All Members</option>
          {members.map((m) => (
            <option key={m.id} value={m.name}>
              {m.name}
            </option>
          ))}
        </select>
        <select
          value={workspaceFilter}
          onChange={(e) => setWorkspaceFilter(e.target.value)}
          className="h-9 rounded-xl border border-line bg-bg px-3 text-xs text-ink outline-none focus:border-forge"
        >
          <option value="All">All Workspaces</option>
          {workspaces.map((w) => (
            <option key={w.id} value={w.name}>
              {w.name}
            </option>
          ))}
          <option value="All Workspaces">Global / Team</option>
        </select>
      </div>

      {/* Timeline */}
      <div className="mt-5 space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line py-10 text-center text-xs text-slate-500">
            No simulated activity events match the current filters.
          </div>
        ) : (
          filtered.map((item) => {
            const vis = getActivityVisual(item.type)
            return (
              <div
                key={item.id}
                onClick={() => setSelectedEvent(item)}
                className="flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-bg p-3.5 transition-colors hover:border-forge/30 hover:bg-white"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${vis.cls}`}
                  >
                    {vis.icon}
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">{item.target}</span>
                      <Badge
                        variant="slate"
                        className="border border-line bg-white text-xs text-slate-600"
                      >
                        {item.type}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{item.details}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      By <span className="font-medium text-slate-600">{item.actor}</span> · Workspace:{' '}
                      <span className="font-medium text-slate-600">{item.workspace}</span>
                    </p>
                  </div>
                </div>
                <span className="text-xs font-medium text-slate-400">{item.timestamp}</span>
              </div>
            )
          })
        )}
      </div>

      {selectedEvent && (
        <EventDetailsDrawer event={selectedEvent} onClose={() => setSelectedEvent(null)} />
      )}
    </div>
  )
}

function EventDetailsDrawer({
  event,
  onClose,
}: {
  event: TeamActivityRecord
  onClose: () => void
}) {
  const vis = getActivityVisual(event.type)
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col border-l border-line bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${vis.cls}`}>
              {vis.icon}
            </span>
            <div>
              <h3 className="font-display text-base font-bold text-ink">
                Activity Event Details
              </h3>
              <p className="text-xs text-slate-500">Simulated collaboration log</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-xs">
          <div className="rounded-xl border border-line bg-bg p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Event Summary
            </p>
            <p className="mt-1 text-sm font-bold text-ink">{event.target}</p>
            <p className="mt-1 leading-relaxed text-slate-600">{event.details}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-line p-3">
              <p className="text-xs text-slate-400">Event Type</p>
              <p className="mt-0.5 font-semibold text-ink">{event.type}</p>
            </div>
            <div className="rounded-xl border border-line p-3">
              <p className="text-xs text-slate-400">Timestamp</p>
              <p className="mt-0.5 font-semibold text-ink">{event.timestamp}</p>
            </div>
            <div className="rounded-xl border border-line p-3">
              <p className="text-xs text-slate-400">Triggered By</p>
              <p className="mt-0.5 font-semibold text-ink">{event.actor}</p>
            </div>
            <div className="rounded-xl border border-line p-3">
              <p className="text-xs text-slate-400">Workspace</p>
              <p className="mt-0.5 font-semibold text-ink">{event.workspace}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
