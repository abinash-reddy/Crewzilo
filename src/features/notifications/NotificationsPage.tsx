import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, Bell, CheckCheck, RefreshCw, Search, UsersRound, type LucideIcon } from 'lucide-react'
import { ArtImage } from '@/components/illustrations/ArtImage'
import { PageHero } from '@/components/ui/PageHero'
import { pageTitle } from '@/config/brand'
import {
  notificationLink,
  useMarkRead,
  useNotifications,
  type AppNotification,
} from '@/features/notifications/api/notificationsApi'
import { cn } from '@/lib/utils'
import { timeAgo } from '@/lib/timeAgo'

const CATEGORY: Record<string, { label: string; icon: LucideIcon }> = {
  execution: { label: 'Runs', icon: Activity },
  team: { label: 'Team', icon: UsersRound },
  workspace: { label: 'Workspaces', icon: UsersRound },
}
const categoryOf = (key: string) => CATEGORY[key] ?? { label: key.replace(/_/g, ' '), icon: Bell }

function Row({ item, onRead }: { item: AppNotification; onRead: (id: string) => void }) {
  const { label, icon: Icon } = categoryOf(item.category)
  const link = notificationLink(item)
  const urgent = item.priority === 'high' || item.priority === 'urgent'
  return (
    <li className={cn('flex items-start gap-4 px-5 py-4 sm:px-6', !item.is_read && 'bg-gold-soft/40')}>
      <span
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
          urgent ? 'bg-danger-soft text-danger' : 'bg-mist text-ink'
        )}
      >
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-semibold text-ink">
          <span className="min-w-0 truncate">{item.title}</span>
          {!item.is_read && <span className="h-2 w-2 shrink-0 rounded-full bg-gold" role="img" aria-label="Unread" />}
        </p>
        <p className="mt-0.5 break-words text-sm leading-relaxed text-ink-soft">{item.body}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="text-xs text-ink-soft">
            {label} · <time dateTime={item.created_at}>{timeAgo(item.created_at)}</time>
          </span>
          {link && (
            <Link to={link} onClick={() => !item.is_read && onRead(item.id)} className="font-semibold text-ink underline underline-offset-4 hover:no-underline">
              Open
            </Link>
          )}
          {!item.is_read && (
            <button type="button" onClick={() => onRead(item.id)} className="font-medium text-ink-soft hover:text-ink">
              Mark as read
            </button>
          )}
        </div>
      </div>
    </li>
  )
}

export function NotificationsPage() {
  const query = useNotifications()
  const markRead = useMarkRead()
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    document.title = pageTitle('Notifications')
  }, [])

  const items = query.data?.notifications ?? []
  const unread = query.data?.unreadCount ?? 0
  const categories = [...new Set(items.map((n) => n.category))]
  const needle = search.trim().toLowerCase()
  const shown = items.filter(
    (n) =>
      (filter === 'all' || (filter === 'unread' ? !n.is_read : n.category === filter)) &&
      (!needle || `${n.title} ${n.body}`.toLowerCase().includes(needle))
  )
  const tabs = [
    { id: 'all', label: 'All', count: items.length },
    { id: 'unread', label: 'Unread', count: items.filter((n) => !n.is_read).length },
    ...categories.map((c) => ({ id: c, label: categoryOf(c).label, count: items.filter((n) => n.category === c).length })),
  ]

  return (
    <div className="space-y-6">
      <PageHero
        art="alerts"
        title="Notifications"
        description="Runs that need a look, team invitations and changes to your workspaces."
        badge={query.data ? (unread > 0 ? `${unread} unread` : 'All caught up') : undefined}
      >
        <button
          type="button"
          disabled={unread === 0 || markRead.isPending}
          onClick={() => markRead.mutate(undefined)}
          className="btn-gold h-10 px-5 text-sm disabled:cursor-not-allowed disabled:opacity-40"
        >
          <CheckCheck className="h-4 w-4" aria-hidden /> Mark all as read
        </button>
      </PageHero>

      {markRead.isError && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          That could not be saved: {(markRead.error as Error).message}
        </p>
      )}

      <section aria-label="Your notifications" className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3.5 sm:px-6">
          <div role="group" aria-label="Filter" className="flex flex-wrap gap-1.5">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={filter === t.id}
                onClick={() => setFilter(t.id)}
                className={cn(
                  'h-9 rounded-full px-3.5 text-sm font-medium capitalize',
                  filter === t.id ? 'bg-forge text-on-primary' : 'text-ink-soft hover:bg-mist hover:text-ink'
                )}
              >
                {t.label} <span className="tabular-nums opacity-60">{t.count}</span>
              </button>
            ))}
          </div>
          <label className="relative ml-auto w-full sm:w-64">
            <span className="sr-only">Search notifications</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" aria-hidden />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search"
              className="h-10 w-full rounded-xl border border-line bg-white pl-9 pr-3 text-sm outline-none focus:border-forge"
            />
          </label>
        </div>

        {query.isLoading ? (
          <div className="space-y-3 p-6" role="status" aria-label="Loading notifications">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-mist" />
            ))}
          </div>
        ) : query.isError ? (
          <div role="alert" className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <p className="text-sm text-danger">Notifications could not be loaded: {(query.error as Error).message}</p>
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:border-ink"
            >
              <RefreshCw className="h-4 w-4" aria-hidden /> Try again
            </button>
          </div>
        ) : shown.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <ArtImage name="alerts" className="h-40 w-auto" />
            <p className="mt-4 font-semibold text-ink">{items.length === 0 ? 'Nothing yet' : 'Nothing matches'}</p>
            <p className="mt-1 max-w-sm text-sm text-ink-soft">
              {items.length === 0
                ? 'You will hear from us here when a run fails, someone invites you to a team or a workspace changes.'
                : 'Try another filter or a different search.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((n) => (
              <Row key={n.id} item={n} onRead={(id) => markRead.mutate(id)} />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
