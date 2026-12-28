import { useState } from 'react'
import { Megaphone, Plus, Search, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useNotificationsStore } from '@/features/notifications/store/useNotificationsStore'
import type {
  AnnouncementItem,
  NotificationPriority,
} from '@/features/notifications/types/notificationTypes'

interface AnnouncementsPanelProps {
  openCreateExternal?: boolean
  onCloseCreateExternal?: () => void
  onFeedback?: (msg: string) => void
}

export function AnnouncementsPanel({
  openCreateExternal = false,
  onCloseCreateExternal,
  onFeedback,
}: AnnouncementsPanelProps) {
  const announcements = useNotificationsStore((s) => s.announcements)
  const upsertAnnouncement = useNotificationsStore((s) => s.upsertAnnouncement)
  const deleteAnnouncement = useNotificationsStore((s) => s.deleteAnnouncement)

  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState('All')
  const [localCreateOpen, setLocalCreateOpen] = useState(false)
  const [editing, setEditing] = useState<AnnouncementItem | null>(null)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('Product')
  const [priority, setPriority] =
    useState<NotificationPriority>('Informational')
  const [audience, setAudience] = useState('All Developers')

  const modalOpen = openCreateExternal || localCreateOpen

  const closeModal = () => {
    setLocalCreateOpen(false)
    setEditing(null)
    onCloseCreateExternal?.()
  }

  const openNew = () => {
    setEditing(null)
    setTitle('')
    setDescription('')
    setCategory('Product')
    setPriority('Informational')
    setAudience('All Developers')
    setLocalCreateOpen(true)
  }

  const handleSave = (status: 'Published' | 'Draft') => {
    if (!title.trim() || !description.trim()) return
    upsertAnnouncement(
      {
        title: title.trim(),
        description: description.trim(),
        category,
        priority,
        publishDate: 'Mar 30, 2026',
        audience,
        status,
      },
      editing?.id
    )
    onFeedback?.(
      status === 'Published'
        ? `Published local demo announcement "${title.trim()}".`
        : `Saved draft announcement "${title.trim()}".`
    )
    closeModal()
  }

  const filtered = announcements.filter((a) => {
    if (a.status === 'Archived') return false
    if (catFilter !== 'All' && a.category !== catFilter) return false
    if (
      search.trim() &&
      !a.title.toLowerCase().includes(search.trim().toLowerCase()) &&
      !a.description.toLowerCase().includes(search.trim().toLowerCase())
    ) {
      return false
    }
    return true
  })

  return (
    <>
      <section
        aria-label="Announcements"
        className="space-y-4 rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
              <Megaphone className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                Announcements (Demo)
              </h2>
              <p className="text-xs text-slate-500">
                Local state only — no emails or external push notifications are
                sent.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search announcements..."
                className="h-8 rounded-lg border border-slate-200 pl-8 pr-2.5 text-xs"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              aria-label="Filter announcements"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
            >
              <option value="All">All Categories</option>
              <option value="Product">Product</option>
              <option value="Engineering">Engineering</option>
              <option value="Security">Security</option>
            </select>
            <Button
              type="button"
              onClick={openNew}
              className="h-8 rounded-xl bg-forge px-3 text-xs font-semibold text-on-primary cursor-pointer"
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Create Announcement
            </Button>
          </div>
        </div>

        <div className="space-y-3">
          {filtered.map((ann) => (
            <div
              key={ann.id}
              className={
                ann.featured
                  ? 'rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50/70 to-emerald-50/50 p-4'
                  : 'rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4'
              }
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-white px-2 py-0.5 text-xs font-bold text-forge shadow-2xs">
                      {ann.category}
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-forge-bright">
                      {ann.status}
                    </span>
                    <span className="text-xs text-slate-400">
                      {ann.publishDate} · {ann.audience}
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-display text-sm font-bold text-ink">
                    {ann.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    {ann.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    deleteAnnouncement(ann.id)
                    onFeedback?.(`Deleted demo announcement "${ann.title}".`)
                  }}
                  aria-label={`Delete ${ann.title}`}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-rose-500 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Create Announcement"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-base font-bold text-ink">
                Create Demo Announcement
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Title *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Announcement title"
                  className="h-9 w-full rounded-xl border border-slate-200 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Description *
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 p-2.5"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5"
                  >
                    <option value="Product">Product</option>
                    <option value="Engineering">Engineering</option>
                    <option value="Security">Security</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Audience
                  </label>
                  <input
                    type="text"
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    className="h-9 w-full rounded-xl border border-slate-200 px-3"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleSave('Draft')}
                  className="h-9 rounded-xl text-xs cursor-pointer"
                >
                  Save Draft
                </Button>
                <Button
                  type="button"
                  onClick={() => handleSave('Published')}
                  className="h-9 rounded-xl bg-forge px-4 text-xs text-on-primary cursor-pointer"
                >
                  Publish Demo
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
