import { useState } from 'react'
import { Check, Layers, X } from 'lucide-react'
import { useNotificationsStore } from '@/features/notifications/store/useNotificationsStore'
import type { SystemUpdateItem } from '@/features/notifications/types/notificationTypes'
import { cn } from '@/lib/utils'

export function SystemUpdatesPanel({
  onFeedback,
}: {
  onFeedback?: (msg: string) => void
}) {
  const updates = useNotificationsStore((s) => s.updates)
  const markUpdateRead = useNotificationsStore((s) => s.markUpdateRead)
  const [drawerItem, setDrawerItem] = useState<SystemUpdateItem | null>(null)

  return (
    <>
      <section
        aria-label="System Updates"
        className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
              <Layers className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                System Updates & Releases (Demo Content)
              </h2>
              <p className="text-xs text-slate-500">
                Sample release notes, planned integration updates, and
                illustrative maintenance notices.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {updates.map((upd) => (
            <div
              key={upd.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-bold text-forge">
                    {upd.kind}
                  </span>
                  {upd.version && (
                    <span className="font-mono text-xs font-bold text-ink">
                      {upd.version}
                    </span>
                  )}
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-xs font-semibold',
                      upd.status === 'New'
                        ? 'bg-emerald-50 text-forge-bright'
                        : 'bg-slate-200 text-slate-600'
                    )}
                  >
                    {upd.status}
                  </span>
                  <span className="text-xs text-slate-400">{upd.date}</span>
                </div>
                <p className="mt-1.5 font-display text-sm font-bold text-ink">
                  {upd.title}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {upd.description}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {!upd.read && (
                  <button
                    type="button"
                    onClick={() => {
                      markUpdateRead(upd.id)
                      onFeedback?.(`Marked "${upd.title}" as read.`)
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-forge-bright cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Mark Read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDrawerItem(upd)}
                  className="h-8 rounded-lg border border-emerald-200 bg-white px-3 text-xs font-semibold text-forge hover:bg-emerald-50 cursor-pointer"
                >
                  Details
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {drawerItem && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={drawerItem.title}
        >
          <div
            className="fixed inset-0"
            onClick={() => setDrawerItem(null)}
          />
          <div className="relative z-10 h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-semibold text-forge">
                  {drawerItem.kind} · {drawerItem.date}
                </span>
                <h3 className="mt-1 font-display text-lg font-bold text-ink">
                  {drawerItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDrawerItem(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-slate-600">
              {drawerItem.description}
            </p>
            <ul className="mt-4 space-y-2 text-xs text-slate-700">
              {drawerItem.details.map((d, i) => (
                <li
                  key={i}
                  className="rounded-xl bg-slate-50 px-3 py-2"
                >
                  {d}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  )
}
