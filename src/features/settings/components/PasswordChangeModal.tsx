import { useState } from 'react'
import { Lock, ShieldAlert, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface PasswordChangeModalProps {
  open: boolean
  onClose: () => void
  onSimulatedSuccess: () => void
}

function getStrength(pw: string): { label: string; pct: number; cls: string } {
  let score = 0
  if (pw.length >= 8) score += 25
  if (/[A-Z]/.test(pw)) score += 25
  if (/[0-9]/.test(pw)) score += 25
  if (/[^A-Za-z0-9]/.test(pw)) score += 25
  if (score <= 25) return { label: 'Weak', pct: 25, cls: 'bg-red-500' }
  if (score <= 50) return { label: 'Fair', pct: 50, cls: 'bg-amber-500' }
  if (score <= 75) return { label: 'Good', pct: 75, cls: 'bg-sky-500' }
  return { label: 'Strong', pct: 100, cls: 'bg-forge-bright' }
}

export function PasswordChangeModal({
  open,
  onClose,
  onSimulatedSuccess,
}: PasswordChangeModalProps) {
  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [error, setError] = useState('')

  if (!open) return null

  const strength = getStrength(newPw)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentPw.trim()) {
      setError('Enter your current demo password placeholder.')
      return
    }
    if (newPw.length < 8) {
      setError('New password must be at least 8 characters.')
      return
    }
    if (newPw !== confirmPw) {
      setError('New password and confirmation do not match.')
      return
    }

    // Never store passwords in localStorage or logs
    setCurrentPw('')
    setNewPw('')
    setConfirmPw('')
    setError('')
    onSimulatedSuccess()
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-mint text-forge">
              <Lock className="h-4 w-4" />
            </span>
            <h3 className="font-display text-base font-bold text-ink">
              Change Password (Demo Simulation)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Frontend simulation only. Passwords are validated locally and never stored in
            localStorage or transmitted.
          </span>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink">
              Current Password
            </label>
            <input
              type="password"
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              placeholder="Enter current password"
              className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-forge"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-ink">
                New Password
              </label>
              {newPw && (
                <span className="text-xs font-semibold text-slate-600">
                  Strength: {strength.label}
                </span>
              )}
            </div>
            <input
              type="password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              placeholder="At least 8 characters"
              className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-forge"
            />
            {newPw && (
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full transition-all ${strength.cls}`}
                  style={{ width: `${strength.pct}%` }}
                />
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-ink">
              Confirm New Password
            </label>
            <input
              type="password"
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              placeholder="Re-enter new password"
              className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-forge"
            />
          </div>

          {error && <p className="text-xs font-medium text-red-600">{error}</p>}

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
              className="h-9 rounded-xl bg-forge px-4 text-xs font-semibold text-on-primary hover:bg-forge-deep"
            >
              Simulate Update
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
