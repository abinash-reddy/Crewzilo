import { useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Code2,
  Crown,
  Eye,
  LayoutGrid,
  List,
  MoreHorizontal,
  Search,
  Shield,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { MemberDetailsDrawer } from '@/features/team/components/MemberDetailsDrawer'
import { useTeamStore } from '@/features/team/store/useTeamStore'
import type {
  MemberStatus,
  TeamMember,
} from '@/features/team/types/teamTypes'
import { cn } from '@/lib/utils'

interface TeamMembersTableProps {
  showViewToggle?: boolean
  onInviteMember?: () => void
  onFeedback?: (msg: string, ok?: boolean) => void
}

function roleBadge(role: string) {
  switch (role) {
    case 'Owner':
      return { Icon: Crown, cls: 'bg-emerald-50 text-forge' }
    case 'Admin':
      return { Icon: Shield, cls: 'bg-emerald-50 text-forge-deep' }
    case 'Developer':
      return { Icon: Code2, cls: 'bg-sky-50 text-sky-700' }
    case 'Collaborator':
      return { Icon: Users, cls: 'bg-emerald-50 text-forge-bright' }
    default:
      return { Icon: Eye, cls: 'bg-slate-100 text-slate-600' }
  }
}

export function TeamMembersTable({
  showViewToggle = false,
  onInviteMember,
  onFeedback,
}: TeamMembersTableProps) {
  const members = useTeamStore((s) => s.members)
  const updateMember = useTeamStore((s) => s.updateMember)
  const removeMember = useTeamStore((s) => s.removeMember)
  const isLive = useTeamStore((s) => s.mode === 'live')

  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState<'All' | MemberStatus>('All')
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [drawerMember, setDrawerMember] = useState<TeamMember | null>(null)
  const [editTarget, setEditTarget] = useState<TeamMember | null>(null)
  const [editName, setEditName] = useState('')
  const [editRole, setEditRole] = useState('')
  const [removeTarget, setRemoveTarget] = useState<TeamMember | null>(null)

  const ownerCount = members.filter((m) => m.role === 'Owner').length

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return members.filter((m) => {
      if (roleFilter !== 'All' && m.role !== roleFilter) return false
      if (statusFilter !== 'All' && m.status !== statusFilter) return false
      if (q) {
        const hit =
          m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [members, roleFilter, statusFilter, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const rows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize)

  const openEdit = (m: TeamMember) => {
    setEditTarget(m)
    setEditName(m.name)
    setEditRole(m.role)
  }

  return (
    <>
      <section
        aria-label="Team Members"
        className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
      >
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
              <Users className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-ink">
              Team Members ({filtered.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder="Search by name or email..."
                className="h-8 rounded-lg border border-slate-200 pl-8 pr-2.5 text-xs"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value)
                setPage(1)
              }}
              aria-label="Filter by role"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
            >
              <option value="All">All Roles</option>
              <option value="Owner">Owner</option>
              <option value="Admin">Admin</option>
              <option value="Developer">Developer</option>
              <option value="Collaborator">Collaborator</option>
              <option value="Viewer">Viewer</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'All' | MemberStatus)
                setPage(1)
              }}
              aria-label="Filter by status"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
            >
              <option value="All">All Status</option>
              <option value="Active">Active</option>
              <option value="Pending">Pending</option>
              <option value="Suspended">Suspended</option>
            </select>

            {showViewToggle && (
              <div className="flex rounded-lg border border-slate-200 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  aria-label="Table view"
                  className={cn(
                    'rounded p-1 cursor-pointer',
                    viewMode === 'table'
                      ? 'bg-forge text-on-primary'
                      : 'text-slate-500'
                  )}
                >
                  <List className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  aria-label="Card view"
                  className={cn(
                    'rounded p-1 cursor-pointer',
                    viewMode === 'cards'
                      ? 'bg-forge text-on-primary'
                      : 'text-slate-500'
                  )}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {onInviteMember && showViewToggle && (
              <Button
                type="button"
                onClick={onInviteMember}
                className="h-8 rounded-lg bg-forge px-3 text-xs font-semibold text-on-primary cursor-pointer"
              >
                + Add Member
              </Button>
            )}
          </div>
        </div>

        {viewMode === 'cards' && showViewToggle ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((m) => {
              const { Icon, cls } = roleBadge(m.role)
              return (
                <div
                  key={m.id}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-4 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display font-bold text-ink">
                        {m.name}
                      </p>
                      <p className="text-xs text-slate-500">{m.email}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}
                    >
                      <Icon className="h-3 w-3" />
                      {m.role}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    {m.status} · Last active: {m.lastActive}
                  </p>
                  <div className="mt-3 flex gap-3">
                    <button
                      type="button"
                      onClick={() => setDrawerMember(m)}
                      className="font-semibold text-forge hover:underline cursor-pointer"
                    >
                      View Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(m)}
                      className="font-semibold text-slate-600 hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-3">Member</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Last Active</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((m, idx) => {
                  const { Icon, cls } = roleBadge(m.role)
                  const isFinalOwner = m.role === 'Owner' && ownerCount <= 1
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-2 text-slate-400">
                        {(safePage - 1) * pageSize + idx + 1}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-ink">
                        {m.name}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-500">{m.email}</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}
                        >
                          <Icon className="h-3 w-3" />
                          {m.role}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
                            m.status === 'Active'
                              ? 'bg-emerald-50 text-forge-bright'
                              : m.status === 'Pending'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-rose-50 text-rose-600'
                          )}
                        >
                          {m.status}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-500">
                        {m.lastActive}
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="relative inline-block">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenMenuId((prev) =>
                                prev === m.id ? null : m.id
                              )
                            }
                            aria-label={`Actions for ${m.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
                          >
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </button>

                          {openMenuId === m.id && (
                            <div className="absolute right-0 top-8 z-30 w-40 rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-lg">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null)
                                  setDrawerMember(m)
                                }}
                                className="flex w-full rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                View Profile
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null)
                                  openEdit(m)
                                }}
                                className="flex w-full rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                Edit / Change Role
                              </button>
                              {!isFinalOwner && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null)
                                      const next =
                                        m.status === 'Suspended'
                                          ? 'Active'
                                          : 'Suspended'
                                      void updateMember(m.id, { status: next }).then((r) =>
                                        onFeedback?.(
                                          r.ok
                                            ? `${next === 'Suspended' ? 'Suspended' : 'Reactivated'} ${m.name}.`
                                            : r.message,
                                          r.ok
                                        )
                                      )
                                    }}
                                    className="flex w-full rounded-lg px-2.5 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-50 cursor-pointer"
                                  >
                                    {m.status === 'Suspended'
                                      ? 'Reactivate'
                                      : 'Suspend Member'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null)
                                      setRemoveTarget(m)
                                    }}
                                    className="flex w-full rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  >
                                    Remove Member
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value))
              setPage(1)
            }}
            aria-label="Rows per page"
            className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-xs"
          >
            <option value={5}>5 / page</option>
            <option value={10}>10 / page</option>
          </select>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 text-slate-500">
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      <MemberDetailsDrawer
        member={drawerMember}
        onClose={() => setDrawerMember(null)}
      />

      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Team Member"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="font-display text-base font-bold text-ink">
              Edit {editTarget.name}
            </h3>
            <div className="mt-3 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Name
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Role
                </label>
                <select
                  value={editRole}
                  disabled={editTarget.role === 'Owner' && ownerCount <= 1}
                  onChange={(e) => setEditRole(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 disabled:bg-slate-50"
                >
                  <option value="Owner">Owner</option>
                  <option value="Admin">Admin</option>
                  <option value="Developer">Developer</option>
                  <option value="Collaborator">Collaborator</option>
                  <option value="Viewer">Viewer</option>
                </select>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditTarget(null)}
                className="h-8 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={async () => {
                  const result = await updateMember(editTarget.id, {
                    name: editName.trim() || editTarget.name,
                    role: editRole,
                  })
                  onFeedback?.(result.message, result.ok)
                  setEditTarget(null)
                }}
                className="h-8 rounded-xl bg-forge px-3 text-xs text-on-primary cursor-pointer"
              >
                Save
              </Button>
            </div>
          </div>
        </div>
      )}

      {removeTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Remove Team Member"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="font-display text-base font-bold text-ink">
              Remove {removeTarget.name}?
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              {isLive
                ? 'They lose access to this team and its workspaces immediately.'
                : 'Removes this demo member from the local team list.'}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRemoveTarget(null)}
                className="h-8 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={async () => {
                  const result = await removeMember(removeTarget.id)
                  onFeedback?.(result.message, result.ok)
                  setRemoveTarget(null)
                }}
                className="h-8 rounded-xl bg-rose-600 px-3 text-xs text-white cursor-pointer"
              >
                Remove
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
