import { useState } from 'react'
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Coins,
  Download,
  GitBranch,
  Search,
  UserPlus,
} from 'lucide-react'
import { useNotificationsStore } from '@/features/notifications/store/useNotificationsStore'

interface ActivityFeedPanelProps {
  compact?: boolean
  onViewFullActivity?: () => void
  onFeedback?: (msg: string) => void
}

function eventIcon(category: string) {
  switch (category) {
    case 'Deployment':
      return { Icon: CheckCircle2, cls: 'bg-emerald-50 text-forge-bright' }
    case 'Agent Update':
      return { Icon: GitBranch, cls: 'bg-emerald-50 text-forge' }
    case 'User Invitation':
      return { Icon: UserPlus, cls: 'bg-emerald-50 text-forge-deep' }
    default:
      return { Icon: Coins, cls: 'bg-emerald-50 text-forge' }
  }
}

export function ActivityFeedPanel({
  compact = false,
  onViewFullActivity,
  onFeedback,
}: ActivityFeedPanelProps) {
  const activityFeed = useNotificationsStore((s) => s.activityFeed)
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState('All')

  const filtered = activityFeed.filter((item) => {
    if (catFilter !== 'All' && item.category !== catFilter) return false
    if (
      search.trim() &&
      !item.event.toLowerCase().includes(search.trim().toLowerCase()) &&
      !item.actor.toLowerCase().includes(search.trim().toLowerCase())
    ) {
      return false
    }
    return true
  })

  const visible = compact ? filtered.slice(0, 5) : filtered

  const handleExport = () => {
    const header = 'ID,Actor (Demo),Event,Object,Category,Timestamp\n'
    const body = filtered
      .map(
        (a) =>
          `"${a.id}","${a.actor}","${a.event}","${a.relatedObject}","${a.category}","${a.timestamp}"`
      )
      .join('\n')
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'agentforge-activity-feed-demo.csv'
    a.click()
    URL.revokeObjectURL(url)
    onFeedback?.('Exported activity feed CSV (Demo).')
  }

  return (
    <section
      aria-label={compact ? 'Activity Timeline' : 'Activity Feed'}
      className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
            <Activity className="h-4 w-4" />
          </span>
          <h2 className="font-display text-base font-bold text-ink">
            {compact ? 'Activity Timeline' : 'Activity Feed (Demo)'}
          </h2>
        </div>

        {compact && onViewFullActivity ? (
          <button
            type="button"
            onClick={onViewFullActivity}
            className="inline-flex items-center gap-1 text-xs font-semibold text-forge hover:underline cursor-pointer"
          >
            <span>View Full Activity</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search actor or event..."
                className="h-8 rounded-lg border border-slate-200 pl-8 pr-2.5 text-xs"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              aria-label="Filter activity category"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
            >
              <option value="All">All Categories</option>
              <option value="Deployment">Deployment</option>
              <option value="Agent Update">Agent Update</option>
              <option value="User Invitation">User Invitation</option>
              <option value="Payment">Payment</option>
            </select>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          </div>
        )}
      </div>

      <div className="relative space-y-4 pl-7 before:absolute before:left-[13px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
        {visible.map((item) => {
          const { Icon, cls } = eventIcon(item.category)
          return (
            <div key={item.id} className="relative flex items-start justify-between gap-3">
              <span
                className={`absolute -left-7 top-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white shadow-2xs ${cls}`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-xs font-bold text-ink">
                  {item.event}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {item.relatedObject} · Actor: {item.actor}
                </p>
              </div>
              <span className="shrink-0 text-xs text-slate-400">
                {item.timestamp}
              </span>
            </div>
          )
        })}
      </div>
    </section>
  )
}
