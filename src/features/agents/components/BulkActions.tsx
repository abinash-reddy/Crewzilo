import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

interface BulkActionsProps {
  selectedCount: number
  onBulkPublish: () => void
  onBulkUnpublish: () => void
  onBulkArchive: () => void
  onBulkDelete: () => void
}

export function BulkActions({
  selectedCount,
  onBulkPublish,
  onBulkUnpublish,
  onBulkArchive,
  onBulkDelete,
}: BulkActionsProps) {
  const [open, setOpen] = useState(false)

  return (
    <div className="relative">
      <button
        type="button"
        disabled={selectedCount === 0}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 disabled:opacity-45 hover:border-emerald-200 cursor-pointer"
      >
        <span>
          Bulk Actions{selectedCount > 0 ? ` (${selectedCount})` : ''}
        </span>
        <ChevronDown className="h-3.5 w-3.5" />
      </button>

      {open && selectedCount > 0 && (
        <div className="absolute right-0 z-30 mt-1 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-soft">
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onBulkPublish()
            }}
            className="block w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-forge cursor-pointer"
          >
            Publish Selected
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onBulkUnpublish()
            }}
            className="block w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-forge cursor-pointer"
          >
            Unpublish Selected
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onBulkArchive()
            }}
            className="block w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Archive Selected
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onBulkDelete()
            }}
            className="block w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
          >
            Delete Selected
          </button>
        </div>
      )}
    </div>
  )
}
