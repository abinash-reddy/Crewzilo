import { Link } from 'react-router-dom'
import { Archive, ArrowUpRight, Bell, Check, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useNotificationsStore } from '@/features/notifications/store/useNotificationsStore'
import type { NotificationItem } from '@/features/notifications/types/notificationTypes'

interface NotificationDetailsDrawerProps {
  notification: NotificationItem | null
  onClose: () => void
  onFeedback?: (msg: string) => void
}

export function NotificationDetailsDrawer({
  notification,
  onClose,
  onFeedback,
}: NotificationDetailsDrawerProps) {
  const markRead = useNotificationsStore((s) => s.markRead)
  const archiveNotification = useNotificationsStore(
    (s) => s.archiveNotification
  )
  const deleteNotification = useNotificationsStore((s) => s.deleteNotification)

  if (!notification) return null

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Notification ${notification.id}`}
    >
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 flex h-full w-full max-w-md flex-col justify-between overflow-y-auto bg-white p-6 shadow-2xl">
        <div>
          <div className="flex items-start justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-forge">
                <Bell className="h-4 w-4" />
              </span>
              <div>
                <span className="text-xs font-mono text-slate-400">
                  {notification.id}
                </span>
                <h3 className="font-display text-lg font-bold text-ink">
                  {notification.title}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notification details"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 space-y-3 text-xs">
            <p className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 leading-relaxed text-slate-700">
              {notification.description}
            </p>

            {[
              ['Category', notification.category],
              ['Priority', notification.priority],
              ['Status', notification.read ? 'Read' : 'Unread'],
              ['Timestamp', notification.timestamp],
              ...(notification.relatedAgent
                ? [['Related Agent', notification.relatedAgent]]
                : []),
              ...(notification.relatedRef
                ? [['Reference ID (Demo)', notification.relatedRef]]
                : []),
            ].map(([k, v]) => (
              <div
                key={k}
                className="flex justify-between rounded-xl bg-slate-50 px-3 py-2"
              >
                <span className="text-slate-500">{k}</span>
                <span className="font-semibold text-ink">{v}</span>
              </div>
            ))}

            {notification.relatedRoute && (
              <Link
                to={notification.relatedRoute}
                onClick={onClose}
                className="inline-flex items-center gap-1 pt-2 font-semibold text-forge hover:underline"
              >
                <span>Open Related Page</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              markRead(notification.id, !notification.read)
              onFeedback?.(
                `Marked ${notification.id} as ${notification.read ? 'unread' : 'read'}.`
              )
              onClose()
            }}
            className="h-9 flex-1 rounded-xl text-xs cursor-pointer"
          >
            <Check className="mr-1.5 h-3.5 w-3.5" />
            {notification.read ? 'Mark Unread' : 'Mark Read'}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              archiveNotification(notification.id)
              onFeedback?.(`Archived ${notification.id} (Demo).`)
              onClose()
            }}
            className="h-9 rounded-xl text-xs cursor-pointer"
          >
            <Archive className="mr-1.5 h-3.5 w-3.5" />
            Archive
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              deleteNotification(notification.id)
              onFeedback?.(`Deleted demo notification ${notification.id}.`)
              onClose()
            }}
            className="h-9 rounded-xl text-xs text-rose-600 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  )
}
