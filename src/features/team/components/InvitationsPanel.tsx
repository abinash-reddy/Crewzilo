import { useState } from 'react'
import { Check, Copy, Mail, Plus, RefreshCw, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTeamStore } from '@/features/team/store/useTeamStore'
import { cn } from '@/lib/utils'

interface InvitationsPanelProps {
  onInviteClick: () => void
  onFeedback?: (msg: string, ok?: boolean) => void
}

export function InvitationsPanel({
  onInviteClick,
  onFeedback,
}: InvitationsPanelProps) {
  const invitations = useTeamStore((s) => s.invitations)
  const resendInvitation = useTeamStore((s) => s.resendInvitation)
  const cancelInvitation = useTeamStore((s) => s.cancelInvitation)
  const changeInvitationRole = useTeamStore((s) => s.changeInvitationRole)
  const isLive = useTeamStore((s) => s.mode === 'live')

  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [filter, setFilter] = useState<
    'All' | 'Pending' | 'Accepted' | 'Rejected' | 'Expired' | 'Cancelled'
  >('All')

  const filtered = invitations.filter((inv) =>
    filter === 'All' ? true : inv.status === filter
  )

  const handleCopy = async (id: string, link: string) => {
    try {
      await navigator.clipboard.writeText(link)
      setCopiedId(id)
      onFeedback?.('Copied demo invitation placeholder link.')
      window.setTimeout(() => setCopiedId(null), 1500)
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <section
      aria-label="Invitations Management"
      className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
            <Mail className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-base font-bold text-ink">
              Invitations{isLive ? '' : ' (Demo)'}
            </h2>
            <p className="text-xs text-slate-500">
              {isLive
                ? 'Invite links are single-use and delivered by email only; they expire automatically.'
                : 'Simulated invitations — no real emails or active invite tokens are created.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filter}
            onChange={(e) =>
              setFilter(
                e.target.value as
                  | 'All'
                  | 'Pending'
                  | 'Accepted'
                  | 'Rejected'
                  | 'Expired'
                  | 'Cancelled'
              )
            }
            aria-label="Filter invitations"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
          >
            <option value="All">All Invitations</option>
            <option value="Pending">Pending</option>
            <option value="Accepted">Accepted</option>
            <option value="Rejected">Rejected</option>
            <option value="Expired">Expired</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          <Button
            type="button"
            onClick={onInviteClick}
            className="h-8 rounded-xl bg-forge px-3 text-xs font-semibold text-on-primary cursor-pointer"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Invite Member
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
              <th className="py-2 pr-3">ID</th>
              <th className="py-2 pr-3">Name & Email</th>
              <th className="py-2 pr-3">Role</th>
              <th className="py-2 pr-3">Workspace</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">Sent</th>
              <th className="py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((inv) => (
              <tr key={inv.id} className="hover:bg-slate-50/70">
                <td
                  className="py-2.5 pr-3 font-mono text-xs text-slate-500"
                  title={inv.id}
                >
                  {inv.id.length > 12 ? inv.id.slice(0, 8) : inv.id}
                </td>
                <td className="py-2.5 pr-3">
                  <p className="font-semibold text-ink">{inv.name}</p>
                  <p className="text-xs text-slate-400">{inv.email}</p>
                </td>
                <td className="py-2.5 pr-3">
                  <select
                    value={inv.role}
                    disabled={inv.status !== 'Pending' || isLive}
                    title={
                      isLive
                        ? 'To change the role, cancel this invitation and invite again.'
                        : undefined
                    }
                    onChange={async (e) => {
                      const result = await changeInvitationRole(inv.id, e.target.value)
                      onFeedback?.(result.message, result.ok)
                    }}
                    aria-label={`Role for ${inv.id}`}
                    className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-xs disabled:bg-slate-50"
                  >
                    <option value="Admin">Admin</option>
                    <option value="Developer">Developer</option>
                    <option value="Collaborator">Collaborator</option>
                    <option value="Viewer">Viewer</option>
                  </select>
                </td>
                <td className="py-2.5 pr-3 text-slate-600">{inv.workspace}</td>
                <td className="py-2.5 pr-3">
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-xs font-semibold',
                      inv.status === 'Pending'
                        ? 'bg-amber-50 text-amber-700'
                        : inv.status === 'Accepted'
                          ? 'bg-emerald-50 text-forge-bright'
                          : 'bg-slate-100 text-slate-600'
                    )}
                  >
                    {inv.status}
                  </span>
                </td>
                <td className="py-2.5 pr-3 text-slate-500">{inv.sentAt}</td>
                <td className="py-2.5 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    {inv.demoLink && (
                      <button
                        type="button"
                        onClick={() => handleCopy(inv.id, inv.demoLink)}
                        title="Copy demo invite link"
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 px-2 text-xs font-medium text-slate-600 hover:text-forge cursor-pointer"
                      >
                        {copiedId === inv.id ? (
                          <Check className="h-3 w-3 text-forge-bright" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        Link
                      </button>
                    )}
                    {inv.status === 'Pending' && (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            const result = await resendInvitation(inv.id)
                            onFeedback?.(result.message, result.ok)
                          }}
                          title="Resend demo invite"
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:text-forge cursor-pointer"
                        >
                          <RefreshCw className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const result = await cancelInvitation(inv.id)
                            onFeedback?.(result.message, result.ok)
                          }}
                          title="Cancel demo invite"
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-rose-500 hover:bg-rose-50 cursor-pointer"
                        >
                          <XCircle className="h-3 w-3" />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
