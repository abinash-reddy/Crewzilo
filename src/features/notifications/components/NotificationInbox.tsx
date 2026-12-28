import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Rocket,
  Search,
  Settings,
  Trash2,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { NotificationDetailsDrawer } from '@/features/notifications/components/NotificationDetailsDrawer'
import { useNotificationsStore } from '@/features/notifications/store/useNotificationsStore'
import type {
  NotificationCategory,
  NotificationItem,
  NotificationPriority,
} from '@/features/notifications/types/notificationTypes'
import { cn } from '@/lib/utils'

interface NotificationInboxProps {
  compact?: boolean
  externalSearch?: string
  onViewAll?: () => void
  onFeedback?: (msg: string) => void
}

function catIcon(cat: NotificationCategory) {
  switch (cat) {
    case 'Agent & Deployment':
      return { Icon: Rocket, cls: 'bg-emerald-50 text-forge' }
    case 'Payments & Billing':
      return { Icon: Coins, cls: 'bg-emerald-50 text-forge-bright' }
    case 'Security & Alerts':
      return { Icon: AlertTriangle, cls: 'bg-amber-50 text-amber-600' }
    case 'Users & Subscriptions':
      return { Icon: Users, cls: 'bg-emerald-50 text-forge-deep' }
    default:
      return { Icon: Settings, cls: 'bg-slate-100 text-slate-600' }
  }
}

export function NotificationInbox({
  compact = false,
  externalSearch = '',
  onViewAll,
  onFeedback,
}: NotificationInboxProps) {
  const notifications = useNotificationsStore((s) => s.notifications)
  const markRead = useNotificationsStore((s) => s.markRead)
  const bulkMarkRead = useNotificationsStore((s) => s.bulkMarkRead)
  const bulkArchive = useNotificationsStore((s) => s.bulkArchive)
  const bulkDelete = useNotificationsStore((s) => s.bulkDelete)

  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState<'All' | NotificationCategory>('All')
  const [prioFilter, setPrioFilter] = useState<'All' | NotificationPriority>(
    'All'
  )
  const [readFilter, setReadFilter] = useState<'all' | 'unread' | 'read'>('all')
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(6)
  const [drawerItem, setDrawerItem] = useState<NotificationItem | null>(null)
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false)

  const effectiveSearch = (externalSearch || search).trim().toLowerCase()

  const filtered = useMemo(() => {
    const list = notifications.filter((n) => {
      if (n.archived) return false
      if (catFilter !== 'All' && n.category !== catFilter) return false
      if (prioFilter !== 'All' && n.priority !== prioFilter) return false
      if (readFilter === 'unread' && n.read) return false
      if (readFilter === 'read' && !n.read) return false
      if (effectiveSearch) {
        const hit =
          n.title.toLowerCase().includes(effectiveSearch) ||
          n.description.toLowerCase().includes(effectiveSearch) ||
          n.category.toLowerCase().includes(effectiveSearch)
        if (!hit) return false
      }
      return true
    })
    return [...list].sort((a, b) =>
      sortOrder === 'newest'
        ? a.dateOrder - b.dateOrder
        : b.dateOrder - a.dateOrder
    )
  }, [
    notifications,
    catFilter,
    prioFilter,
    readFilter,
    effectiveSearch,
    sortOrder,
  ])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const rows = compact
    ? filtered.slice(0, 5)
    : filtered.slice((safePage - 1) * pageSize, safePage * pageSize)

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  return (
    <>
      <section
        aria-label={compact ? 'Recent Notifications' : 'All Notifications'}
        className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
      >
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
              <Bell className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-ink">
              {compact ? 'Recent Notifications' : `All Notifications (${filtered.length})`}
            </h2>
          </div>

          {compact && onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="inline-flex items-center gap-1 text-xs font-semibold text-forge hover:underline cursor-pointer"
            >
              <span>View All</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {!compact && (
          <div className="mb-4 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value)
                    setPage(1)
                  }}
                  placeholder="Search notifications..."
                  className="h-8 w-full rounded-lg border border-slate-200 pl-8 pr-2.5 text-xs"
                />
              </div>

              <select
                value={catFilter}
                onChange={(e) => {
                  setCatFilter(e.target.value as 'All' | NotificationCategory)
                  setPage(1)
                }}
                aria-label="Filter by category"
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
              >
                <option value="All">All Categories</option>
                <option value="Agent & Deployment">Agent & Deployment</option>
                <option value="Payments & Billing">Payments & Billing</option>
                <option value="Users & Subscriptions">
                  Users & Subscriptions
                </option>
                <option value="Security & Alerts">Security & Alerts</option>
                <option value="System & Platform">System & Platform</option>
              </select>

              <select
                value={prioFilter}
                onChange={(e) => {
                  setPrioFilter(e.target.value as 'All' | NotificationPriority)
                  setPage(1)
                }}
                aria-label="Filter by priority"
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
              >
                <option value="All">All Priorities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
                <option value="Informational">Informational</option>
              </select>

              <select
                value={readFilter}
                onChange={(e) => {
                  setReadFilter(e.target.value as 'all' | 'unread' | 'read')
                  setPage(1)
                }}
                aria-label="Filter by read status"
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
              >
                <option value="all">All</option>
                <option value="unread">Unread</option>
                <option value="read">Read</option>
              </select>

              <select
                value={sortOrder}
                onChange={(e) =>
                  setSortOrder(e.target.value as 'newest' | 'oldest')
                }
                aria-label="Sort notifications"
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
              >
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
              </select>
            </div>

            {selectedIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50/70 px-3 py-2 text-xs">
                <span className="font-semibold text-forge">
                  {selectedIds.length} selected
                </span>
                <button
                  type="button"
                  onClick={() => {
                    bulkMarkRead(selectedIds)
                    onFeedback?.(`Marked ${selectedIds.length} as read.`)
                    setSelectedIds([])
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-semibold text-ink shadow-2xs cursor-pointer"
                >
                  <Check className="h-3 w-3 text-forge-bright" />
                  Mark Read
                </button>
                <button
                  type="button"
                  onClick={() => {
                    bulkArchive(selectedIds)
                    onFeedback?.(`Archived ${selectedIds.length} (Demo).`)
                    setSelectedIds([])
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-semibold text-ink shadow-2xs cursor-pointer"
                >
                  <Archive className="h-3 w-3" />
                  Archive
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmBulkDelete(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-semibold text-rose-600 shadow-2xs cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </button>
              </div>
            )}
          </div>
        )}

        <div className="space-y-2">
          {rows.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No demo notifications match your filters.
            </p>
          ) : (
            rows.map((item) => {
              const { Icon, cls } = catIcon(item.category)
              const checked = selectedIds.includes(item.id)
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    if (!item.read) markRead(item.id, true)
                    setDrawerItem(item)
                  }}
                  className={cn(
                    'flex items-start justify-between gap-3 rounded-xl border p-3 transition-colors cursor-pointer',
                    !item.read
                      ? 'border-emerald-200/80 bg-emerald-50/45'
                      : 'border-slate-100 bg-slate-50/40 hover:bg-slate-50'
                  )}
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    {!compact && (
                      <input
                        type="checkbox"
                        checked={checked}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleSelect(item.id)}
                        aria-label={`Select ${item.title}`}
                        className="mt-1 rounded border-slate-300"
                      />
                    )}
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${cls}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-xs font-bold text-ink">
                        {item.title}
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">
                        {item.description}
                      </p>
                      {!compact && (
                        <span className="mt-1 inline-block text-xs font-medium text-slate-400">
                          {item.category} · {item.priority}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-xs text-slate-400">
                      {item.timestamp}
                    </span>
                    {!item.read && (
                      <span
                        title="Unread"
                        className="h-2 w-2 rounded-full bg-forge"
                      />
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>

        {!compact && totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value))
                setPage(1)
              }}
              aria-label="Rows per page"
              className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-xs"
            >
              <option value={6}>6 / page</option>
              <option value={12}>12 / page</option>
            </select>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="px-2 text-slate-500">
                Page {safePage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      <NotificationDetailsDrawer
        notification={drawerItem}
        onClose={() => setDrawerItem(null)}
        onFeedback={onFeedback}
      />

      {confirmBulkDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Delete Selected Notifications"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="font-display text-base font-bold text-ink">
              Delete {selectedIds.length} notification(s)?
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              Removes the selected local demonstration notifications.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmBulkDelete(false)}
                className="h-8 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => {
                  bulkDelete(selectedIds)
                  onFeedback?.(
                    `Deleted ${selectedIds.length} demo notifications.`
                  )
                  setSelectedIds([])
                  setConfirmBulkDelete(false)
                }}
                className="h-8 rounded-xl bg-rose-600 px-3 text-xs text-white cursor-pointer"
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
