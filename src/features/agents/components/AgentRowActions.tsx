import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Archive,
  BarChart3,
  CheckCircle2,
  Copy,
  Eye,
  Layers,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  Play,
  Trash2,
} from 'lucide-react'
import type { ManagedAgentRecord } from '@/features/agents/types/agentManagementTypes'

interface AgentRowActionsProps {
  agent: ManagedAgentRecord
  onDuplicate: (agent: ManagedAgentRecord) => void
  onRequestPublishToggle: (agent: ManagedAgentRecord) => void
  onRequestArchive: (agent: ManagedAgentRecord) => void
  onRequestDelete: (agent: ManagedAgentRecord) => void
}

export function AgentRowActions({
  agent,
  onDuplicate,
  onRequestPublishToggle,
  onRequestArchive,
  onRequestDelete,
}: AgentRowActionsProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const ref = useRef<HTMLDivElement | null>(null)

  // Live rows carry server-computed rights; demo rows allow every local action.
  const isLive = agent.source === 'live'
  const can = agent.permissions ?? {
    canEdit: true,
    canPublish: true,
    canDelete: true,
  }
  const isArchived = agent.status === 'Archived'

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  return (
    <div ref={ref} className="inline-flex items-center justify-end gap-1">
      {!isLive && (
        <Link
          to={`/app/run/${agent.id}`}
          aria-label={`Test ${agent.name} in Playground`}
          title="Test Agent"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-emerald-50 hover:text-forge"
        >
          <Play className="h-3.5 w-3.5" />
        </Link>
      )}

      {can.canEdit && !isArchived && (
        <Link
          to={`/dev/agents/${agent.id}`}
          aria-label={`Edit ${agent.name}`}
          title="Edit Agent"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-emerald-50 hover:text-forge"
        >
          <Pencil className="h-3.5 w-3.5" />
        </Link>
      )}

      {!isLive && (
        <Link
          to={`/dev/analytics?agent=${agent.id}`}
          aria-label={`View analytics for ${agent.name}`}
          title="View Analytics"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-emerald-50 hover:text-forge"
        >
          <BarChart3 className="h-3.5 w-3.5" />
        </Link>
      )}

      <div className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label={`More actions for ${agent.name}`}
          aria-expanded={menuOpen}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-ink cursor-pointer"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>

        {menuOpen && (
          <div className="absolute right-0 z-30 mt-1 w-44 rounded-xl border border-slate-200/90 bg-white p-1.5 text-left shadow-soft">
            <Link
              to={`/agents/${agent.id}`}
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-forge"
            >
              <Eye className="h-3.5 w-3.5" />
              View Details
            </Link>

            {can.canEdit && (
              <Link
                to={`/dev/agents/${agent.id}/versions`}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-forge"
              >
                <Layers className="h-3.5 w-3.5" />
                Version History
              </Link>
            )}

            {can.canEdit && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  onDuplicate(agent)
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-forge cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                Duplicate Agent
              </button>
            )}

            {can.canPublish && !isArchived && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  onRequestPublishToggle(agent)
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-forge cursor-pointer"
              >
                {agent.status === 'Published' ? (
                  <>
                    <PauseCircle className="h-3.5 w-3.5" />
                    Unpublish
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-forge-bright" />
                    Publish
                  </>
                )}
              </button>
            )}

            {can.canPublish && !isArchived && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  onRequestArchive(agent)
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Archive className="h-3.5 w-3.5" />
                Archive
              </button>
            )}

            {can.canDelete && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  onRequestDelete(agent)
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}

            {isLive && !can.canEdit && (
              <p className="px-2.5 py-1.5 text-xs text-slate-400">
                Read-only access
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
