import { useState } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface AccountDeletionModalProps {
  open: boolean
  mode: 'delete' | 'deactivate'
  onClose: () => void
  onConfirmSimulation: (mode: 'delete' | 'deactivate') => void
}

export function AccountDeletionModal({
  open,
  mode,
  onClose,
  onConfirmSimulation,
}: AccountDeletionModalProps) {
  const [confirmText, setConfirmText] = useState('')
  const [error, setError] = useState('')

  if (!open) return null

  const requiredPhrase = mode === 'delete' ? 'DELETE DEMO' : 'DEACTIVATE DEMO'

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault()
    if (confirmText.trim().toUpperCase() !== requiredPhrase) {
      setError(`Type "${requiredPhrase}" to confirm this frontend demo action.`)
      return
    }
    setConfirmText('')
    setError('')
    onConfirmSimulation(mode)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-base font-bold text-ink">
                {mode === 'delete'
                  ? 'Account Deletion (Frontend Demo Only)'
                  : 'Account Deactivation Preview (Demo Only)'}
              </h3>
              <p className="text-xs text-slate-500">
                No real account or backend data will be deleted.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
          This is a frontend-only demonstration. Confirming will display a simulated
          completion notice without erasing your local demo configuration or any real
          account.
        </p>

        <form onSubmit={handleConfirm} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink">
              Type <code className="rounded bg-slate-100 px-1.5 py-0.5">{requiredPhrase}</code> to proceed
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={requiredPhrase}
              className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-red-500"
            />
            {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-9 rounded-xl border-line text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-9 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700"
            >
              {mode === 'delete' ? 'Simulate Deletion' : 'Simulate Deactivation'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
