import { brand } from '@/config/brand'
import { useState } from 'react'
import { UserPlus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTeamStore } from '@/features/team/store/useTeamStore'

interface InviteMemberModalProps {
  open: boolean
  onClose: () => void
  onInvited: (msg: string) => void
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function InviteMemberModal({
  open,
  onClose,
  onInvited,
}: InviteMemberModalProps) {
  const workspaces = useTeamStore((s) => s.workspaces)
  const inviteMember = useTeamStore((s) => s.inviteMember)
  const isLive = useTeamStore((s) => s.mode === 'live')

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('Developer')
  const [workspace, setWorkspace] = useState(
    workspaces[0]?.name ?? 'AI Research'
  )
  const [message, setMessage] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  // Workspaces can change after mount (demo -> live), so never submit a stale name.
  const workspaceValue = workspaces.some((ws) => ws.name === workspace)
    ? workspace
    : (workspaces[0]?.name ?? '')

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Member name is required.')
      return
    }
    if (!EMAIL_RE.test(email.trim())) {
      setError('Enter a valid email format (e.g. member@example.invalid).')
      return
    }
    setSubmitting(true)
    const result = await inviteMember({
      name: name.trim(),
      email: email.trim(),
      role,
      workspace: workspaceValue,
      message: message.trim() || `Welcome to our ${brand.name} workspace.`,
    })
    setSubmitting(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    onInvited(result.message)
    setName('')
    setEmail('')
    setMessage('')
    setError(null)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Invite Team Member"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-forge">
              <UserPlus className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-base font-bold text-ink">
                Invite Team Member{isLive ? '' : ' (Demo)'}
              </h3>
              <p className="text-xs text-slate-500">
                {isLive
                  ? 'Sends a single-use invitation link by email'
                  : 'Updates local demo state only'}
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
              Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rohan Kapoor"
              className="h-9 w-full rounded-xl border border-slate-200 px-3"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-600">
              Email (example.invalid) *
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="rohan@example.invalid"
              className="h-9 w-full rounded-xl border border-slate-200 px-3"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5"
              >
                <option value="Admin">Admin</option>
                <option value="Developer">Developer</option>
                <option value="Collaborator">Collaborator</option>
                <option value="Viewer">Viewer</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Workspace
              </label>
              <select
                value={workspaceValue}
                onChange={(e) => setWorkspace(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5"
              >
                {workspaces.length === 0 && <option value="">Team-wide</option>}
                {workspaces.map((ws) => (
                  <option key={ws.id} value={ws.name}>
                    {ws.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-600">
              Invitation Message (Optional)
            </label>
            <textarea
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={`Join our ${brand.name} team...`}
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
              disabled={submitting}
              className="h-9 rounded-xl bg-forge px-4 text-xs font-semibold text-on-primary cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Sending...' : 'Send Invitation'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
