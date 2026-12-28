import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ChevronRight,
  Layers,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTeamStore } from '@/features/team/store/useTeamStore'
import type { TeamWorkspace } from '@/features/team/types/teamTypes'

interface WorkspacesPanelProps {
  compact?: boolean
  onViewAll?: () => void
  onFeedback?: (msg: string, ok?: boolean) => void
}

export function WorkspacesPanel({
  compact = false,
  onViewAll,
  onFeedback,
}: WorkspacesPanelProps) {
  const workspaces = useTeamStore((s) => s.workspaces)
  const upsertWorkspace = useTeamStore((s) => s.upsertWorkspace)
  const deleteWorkspace = useTeamStore((s) => s.deleteWorkspace)
  const isLive = useTeamStore((s) => s.mode === 'live')
  const toggleWorkspaceResource = useTeamStore(
    (s) => s.toggleWorkspaceResource
  )

  const [drawerWsId, setDrawerWsId] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<TeamWorkspace | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<TeamWorkspace | null>(null)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const activeDrawerWs = workspaces.find((w) => w.id === drawerWsId) ?? null

  const openNew = () => {
    setEditing(null)
    setName('')
    setDescription('')
    setModalOpen(true)
  }

  const openEdit = (ws: TeamWorkspace) => {
    setEditing(ws)
    setName(ws.name)
    setDescription(ws.description)
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const result = await upsertWorkspace(
      {
        name: name.trim(),
        description: description.trim() || 'Team collaboration workspace.',
        owner: editing?.owner ?? 'Abhinav Reddy',
        memberIds: editing?.memberIds ?? ['mem-1'],
        sharedAgents: editing?.sharedAgents ?? ['CodeGen Pro'],
        sharedWorkflows: editing?.sharedWorkflows ?? ['CI/CD Release Gate'],
      },
      editing?.id
    )
    onFeedback?.(result.message, result.ok)
    if (result.ok) setModalOpen(false)
  }

  return (
    <>
      <section
        aria-label="Workspaces"
        className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
      >
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
              <Layers className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-ink">
              Workspaces ({workspaces.length})
            </h2>
          </div>

          {compact && onViewAll ? (
            <button
              type="button"
              onClick={onViewAll}
              className="inline-flex items-center gap-1 text-xs font-semibold text-forge hover:underline cursor-pointer"
            >
              <span>View All</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <Button
              type="button"
              onClick={openNew}
              className="h-8 rounded-xl bg-forge px-3 text-xs font-semibold text-on-primary cursor-pointer"
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Create Workspace
            </Button>
          )}
        </div>

        <div
          className={
            compact
              ? 'space-y-2.5'
              : 'grid grid-cols-1 gap-4 md:grid-cols-2'
          }
        >
          {(compact ? workspaces.slice(0, 3) : workspaces).map((ws) => (
            <div
              key={ws.id}
              onClick={() => setDrawerWsId(ws.id)}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3.5 transition-colors hover:border-emerald-200 hover:bg-emerald-50/30 cursor-pointer"
            >
              <div className="min-w-0">
                <p className="font-display text-xs font-bold text-ink">
                  {ws.name}
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {ws.description}
                </p>
                {!compact && (
                  <p className="mt-1.5 text-xs text-slate-400">
                    Owner: {ws.owner} · {ws.sharedAgents.length} agents ·{' '}
                    {ws.sharedWorkflows.length} workflows · Updated{' '}
                    {ws.lastUpdated}
                  </p>
                )}
              </div>

              <div
                className="flex shrink-0 items-center gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  {ws.memberIds.length} members
                </span>
                {compact ? (
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openEdit(ws)}
                      aria-label={`Edit ${ws.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-forge cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    {workspaces.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ws)}
                        aria-label={`Delete ${ws.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-rose-500 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Workspace Details Drawer */}
      {activeDrawerWs && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Workspace ${activeDrawerWs.name}`}
        >
          <div
            className="fixed inset-0"
            onClick={() => setDrawerWsId(null)}
          />
          <div className="relative z-10 h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-ink">
                  {activeDrawerWs.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Owner: {activeDrawerWs.owner} · {activeDrawerWs.memberIds.length}{' '}
                  members
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerWsId(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <p className="text-slate-600">{activeDrawerWs.description}</p>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <p className="font-semibold text-ink">Shared Agents</p>
                  <Link
                    to="/dev/agents"
                    className="font-semibold text-forge hover:underline"
                  >
                    My Agents →
                  </Link>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['CodeGen Pro', 'ResearchAI', 'MarketSense', 'SupportBot'].map(
                    (agentName) => {
                      const active =
                        activeDrawerWs.sharedAgents.includes(agentName)
                      return (
                        <button
                          key={agentName}
                          type="button"
                          onClick={async () => {
                            const result = await toggleWorkspaceResource(
                              activeDrawerWs.id,
                              'agent',
                              agentName
                            )
                            if (!result.ok) onFeedback?.(result.message, false)
                          }}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                            active
                              ? 'bg-forge text-on-primary'
                              : 'border border-slate-200 text-slate-600'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {agentName}
                        </button>
                      )
                    }
                  )}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <p className="font-semibold text-ink">
                    Shared Workflows
                  </p>
                  <Link
                    to="/dev/workflows"
                    className="font-semibold text-forge hover:underline"
                  >
                    Workflow Studio →
                  </Link>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'AI Content Creation Pipeline',
                    'Lead Analyzer',
                    'CI/CD Release Gate',
                  ].map((wfName) => {
                    const active =
                      activeDrawerWs.sharedWorkflows.includes(wfName)
                    return (
                      <button
                        key={wfName}
                        type="button"
                        onClick={async () => {
                          const result = await toggleWorkspaceResource(
                            activeDrawerWs.id,
                            'workflow',
                            wfName
                          )
                          if (!result.ok) onFeedback?.(result.message, false)
                        }}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                          active
                            ? 'bg-forge-bright text-on-primary'
                            : 'border border-slate-200 text-slate-600'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {wfName}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'Edit Workspace' : 'Create Workspace'}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="font-display text-base font-bold text-ink">
              {editing ? `Edit ${editing.name}` : isLive ? 'Create Workspace' : 'Create Demo Workspace'}
            </h3>
            <form onSubmit={handleSave} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Workspace Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 px-3"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                  className="h-8 rounded-xl text-xs cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="h-8 rounded-xl bg-forge px-3 text-xs text-on-primary cursor-pointer"
                >
                  Save Workspace
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Delete Workspace"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="font-display text-base font-bold text-ink">
              Delete {deleteTarget.name}?
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              {isLive
                ? 'Deletes this workspace for every member of the team.'
                : 'Removes this local demonstration workspace.'}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteTarget(null)}
                className="h-8 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={async () => {
                  const result = await deleteWorkspace(deleteTarget.id)
                  onFeedback?.(result.message, result.ok)
                  setDeleteTarget(null)
                }}
                className="h-8 rounded-xl bg-rose-600 px-3 text-xs text-white cursor-pointer"
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
