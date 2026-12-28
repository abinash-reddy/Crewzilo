import { AlertTriangle, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface AgentConfirmationModalProps {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  destructive?: boolean
  /** Waiting for the server: confirm is disabled until it answers. */
  busy?: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function AgentConfirmationModal({
  open,
  title,
  description,
  confirmLabel,
  destructive = false,
  busy = false,
  onCancel,
  onConfirm,
}: AgentConfirmationModalProps) {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                destructive
                  ? 'bg-rose-50 text-rose-600'
                  : 'bg-emerald-50 text-forge'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
            </span>
            <h3 className="font-display text-base font-bold text-ink">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation"
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          {description}
        </p>

        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={onConfirm}
            disabled={busy}
            className={
              destructive
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-gradient-to-r from-forge to-forge-deep'
            }
          >
            {busy ? 'Working…' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
