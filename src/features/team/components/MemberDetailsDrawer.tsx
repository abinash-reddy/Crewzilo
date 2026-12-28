import { Link } from 'react-router-dom'
import { User, X } from 'lucide-react'
import type { TeamMember } from '@/features/team/types/teamTypes'

interface MemberDetailsDrawerProps {
  member: TeamMember | null
  onClose: () => void
}

export function MemberDetailsDrawer({
  member,
  onClose,
}: MemberDetailsDrawerProps) {
  if (!member) return null

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Member ${member.name}`}
    >
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-forge">
              <User className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-lg font-bold text-ink">
                {member.name}
              </h3>
              <p className="text-xs text-slate-500">{member.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close member details"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs">
          <div className="space-y-2">
            {[
              ['Role', member.role],
              ['Status', member.status],
              ['Joined Date', member.joinedDate],
              ['Last Active', member.lastActive],
            ].map(([k, v]) => (
              <div
                key={k}
                className="flex justify-between rounded-xl bg-slate-50 px-3 py-2"
              >
                <span className="text-slate-500">{k}</span>
                <span className="font-semibold text-ink">{v}</span>
              </div>
            ))}
          </div>

          <div>
            <p className="mb-1.5 font-semibold text-ink">
              Assigned Workspaces
            </p>
            <div className="flex flex-wrap gap-1.5">
              {member.workspaces.map((ws) => (
                <span
                  key={ws}
                  className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-forge"
                >
                  {ws}
                </span>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 font-semibold text-ink">
              Shared Agents
            </p>
            {member.sharedAgents.length === 0 ? (
              <p className="text-slate-400">No shared agents assigned.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {member.sharedAgents.map((a) => (
                  <Link
                    key={a}
                    to="/dev/agents"
                    className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-forge-bright hover:underline"
                  >
                    {a}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="mb-1 font-semibold text-ink">
              Activity Summary (Demo)
            </p>
            <p className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 text-slate-600">
              {member.activitySummary}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
