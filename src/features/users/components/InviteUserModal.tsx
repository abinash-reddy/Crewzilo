import { brand } from '@/config/brand'
import { useState } from 'react'
import { UserPlus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useUserManagementStore } from '@/features/users/store/useUserManagementStore'
import type { UserAccountType } from '@/features/users/types/userManagementTypes'

interface InviteUserModalProps {
  open: boolean
  onClose: () => void
  onInvited: (msg: string) => void
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function InviteUserModal({
  open,
  onClose,
  onInvited,
}: InviteUserModalProps) {
  const inviteUser = useUserManagementStore((s) => s.inviteUser)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [accountType, setAccountType] = useState<UserAccountType>('Team')
  const [role, setRole] = useState('Developer')
  const [welcome, setWelcome] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (!open) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Full name is required.')
      return
    }
    if (!EMAIL_RE.test(email.trim())) {
      setError('Enter a valid email format (e.g. demo.user@example.invalid).')
      return
    }

    inviteUser({
      name: name.trim(),
      email: email.trim(),
      accountType,
      role,
    })
    onInvited(
      `Added pending demo user "${name.trim()}" (${email.trim()}). No actual email invitation was sent.`
    )
    setName('')
    setEmail('')
    setWelcome('')
    setError(null)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Invite Demo User"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-forge">
              <UserPlus className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-base font-bold text-ink">
                Invite User (Demo)
              </h3>
              <p className="text-xs text-slate-500">
                No actual email invitation is sent
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invite modal"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-xs">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-medium text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1 block font-semibold text-slate-600">
              Full Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Demo Builder"
              className="h-9 w-full rounded-xl border border-slate-200 px-3"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-600">
              Email Address *
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="builder@example.invalid"
              className="h-9 w-full rounded-xl border border-slate-200 px-3"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Account Type
              </label>
              <select
                value={accountType}
                onChange={(e) =>
                  setAccountType(e.target.value as UserAccountType)
                }
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5"
              >
                <option value="Free">Free</option>
                <option value="Paid">Paid</option>
                <option value="Team">Team</option>
                <option value="Enterprise">Enterprise</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Assigned Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5"
              >
                <option value="Developer">Developer</option>
                <option value="Admin">Admin</option>
                <option value="Viewer">Viewer</option>
                <option value="Customer">Customer</option>
                <option value="Collaborator">Collaborator</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-600">
              Optional Welcome Message
            </label>
            <textarea
              rows={2}
              value={welcome}
              onChange={(e) => setWelcome(e.target.value)}
              placeholder={`Welcome to ${brand.name} (demo)...`}
              className="w-full rounded-xl border border-slate-200 p-2.5"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-9 rounded-xl text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-9 rounded-xl bg-forge px-4 text-xs font-semibold text-on-primary cursor-pointer"
            >
              Send Demo Invitation
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
