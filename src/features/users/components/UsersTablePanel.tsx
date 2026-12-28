import { useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  MoreHorizontal,
  Search,
  User,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { usersApi, type UserActivity } from '@/features/auth/api/userTeamWorkspaceApi'
import { useUserManagementStore } from '@/features/users/store/useUserManagementStore'
import type {
  DemoUserRecord,
  UserAccountType,
  UserStatus,
} from '@/features/users/types/userManagementTypes'
import { cn } from '@/lib/utils'

interface UsersTablePanelProps {
  onFeedback?: (msg: string, ok?: boolean) => void
}

function statusPill(st: UserStatus) {
  switch (st) {
    case 'Active':
      return 'bg-emerald-50 text-forge-bright'
    case 'Pending':
      return 'bg-amber-50 text-amber-700'
    case 'Suspended':
      return 'bg-rose-50 text-rose-600'
    case 'Inactive':
      return 'bg-slate-100 text-slate-600'
  }
}

export function UsersTablePanel({ onFeedback }: UsersTablePanelProps) {
  const users = useUserManagementStore((s) => s.users)
  const updateUser = useUserManagementStore((s) => s.updateUser)
  const setUserStatus = useUserManagementStore((s) => s.setUserStatus)
  const deleteUser = useUserManagementStore((s) => s.deleteUser)
  const adminUpdateUser = useUserManagementStore((s) => s.adminUpdateUser)
  const isLive = useUserManagementStore((s) => s.mode === 'live')
  const [activity, setActivity] = useState<UserActivity | null>(null)
  const [activityError, setActivityError] = useState<string | null>(null)

  const changeStatus = async (u: DemoUserRecord, next: 'Active' | 'Suspended') => {
    if (!isLive) {
      setUserStatus(u.id, next)
      onFeedback?.(`${next === 'Active' ? 'Reactivated' : 'Suspended'} demo user ${u.name}.`)
      return
    }
    const result = await adminUpdateUser(u.id, { status: next })
    onFeedback?.(
      result.ok
        ? `${next === 'Active' ? 'Reactivated' : 'Suspended'} ${u.name}'s account.`
        : result.message,
      result.ok
    )
  }

  const openProfile = (u: DemoUserRecord) => {
    setProfileUser(u)
    setActivity(null)
    setActivityError(null)
    if (!isLive) return
    usersApi
      .getActivity(u.id)
      .then((r) => setActivity(r.activity))
      .catch((err) =>
        setActivityError(err instanceof Error ? err.message : 'Could not load activity')
      )
  }

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'All' | UserStatus>('All')
  const [typeFilter, setTypeFilter] = useState<'All' | UserAccountType>('All')
  const [roleFilter, setRoleFilter] = useState('All')
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(6)

  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [profileUser, setProfileUser] = useState<DemoUserRecord | null>(null)
  const [editUserTarget, setEditUserTarget] = useState<DemoUserRecord | null>(
    null
  )
  const [deleteTarget, setDeleteTarget] = useState<DemoUserRecord | null>(null)

  const [editName, setEditName] = useState('')
  const [editRole, setEditRole] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return users.filter((u) => {
      if (statusFilter !== 'All' && u.status !== statusFilter) return false
      if (typeFilter !== 'All' && u.accountType !== typeFilter) return false
      if (roleFilter !== 'All' && u.role !== roleFilter) return false
      if (q) {
        const hit =
          u.id.toLowerCase().includes(q) ||
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [users, statusFilter, typeFilter, roleFilter, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const rows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize)

  const openEdit = (u: DemoUserRecord) => {
    setEditUserTarget(u)
    setEditName(u.name)
    setEditRole(u.role)
  }

  return (
    <>
      <section
        aria-label="Users Management"
        className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
      >
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
              <User className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-ink">
              Platform Users ({filtered.length}{isLive ? '' : ' Demo'})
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
                placeholder="Search name, email, ID..."
                className="h-8 rounded-lg border border-slate-200 pl-8 pr-2.5 text-xs"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'All' | UserStatus)
                setPage(1)
              }}
              aria-label="Filter by user status"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Pending">Pending</option>
              <option value="Suspended">Suspended</option>
              <option value="Inactive">Inactive</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as 'All' | UserAccountType)
                setPage(1)
              }}
              aria-label="Filter by account type"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
            >
              <option value="All">All Types</option>
              <option value="Free">Free</option>
              <option value="Paid">Paid</option>
              <option value="Team">Team</option>
              <option value="Enterprise">Enterprise</option>
            </select>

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
              <option value="Viewer">Viewer</option>
              <option value="Customer">Customer</option>
              <option value="Collaborator">Collaborator</option>
            </select>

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
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={cn(
                  'rounded p-1 cursor-pointer',
                  viewMode === 'grid'
                    ? 'bg-forge text-on-primary'
                    : 'text-slate-500'
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {viewMode === 'grid' ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((u) => (
              <div
                key={u.id}
                className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-4 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display font-bold text-ink">
                      {u.name}
                    </p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </div>
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-xs font-semibold',
                      statusPill(u.status)
                    )}
                  >
                    {u.status}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  {u.accountType} · {u.role} · Joined {u.joinedDate}
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => openProfile(u)}
                    className="text-xs font-semibold text-forge hover:underline cursor-pointer"
                  >
                    View Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(u)}
                    className="text-xs font-semibold text-slate-600 hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
                  <th className="py-2 pr-3">User ID</th>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email (Demo)</th>
                  <th className="py-2 pr-3">Account Type</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Joined</th>
                  <th className="py-2 pr-3">Last Active</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-3 font-mono text-xs text-slate-500">
                      {u.id}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-ink">
                      {u.name}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-500">{u.email}</td>
                    <td className="py-2.5 pr-3">{u.accountType}</td>
                    <td className="py-2.5 pr-3">
                      <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-forge">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-xs font-semibold',
                          statusPill(u.status)
                        )}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-500">
                      {u.joinedDate}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-500">
                      {u.lastActive}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="relative inline-block">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenuId((prev) =>
                              prev === u.id ? null : u.id
                            )
                          }
                          aria-label={`Actions for ${u.name}`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
                        >
                          <MoreHorizontal className="h-3.5 w-3.5" />
                        </button>

                        {openMenuId === u.id && (
                          <div className="absolute right-0 top-8 z-30 w-40 rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-lg">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null)
                                openProfile(u)
                              }}
                              className="flex w-full rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              View Profile
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null)
                                openEdit(u)
                              }}
                              className="flex w-full rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              Edit / Change Role
                            </button>
                            {u.status === 'Suspended' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null)
                                  void changeStatus(u, 'Active')
                                }}
                                className="flex w-full rounded-lg px-2.5 py-1.5 text-xs font-medium text-forge-bright hover:bg-emerald-50 cursor-pointer"
                              >
                                Reactivate User
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null)
                                  void changeStatus(u, 'Suspended')
                                }}
                                className="flex w-full rounded-lg px-2.5 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-50 cursor-pointer"
                              >
                                Suspend User
                              </button>
                            )}
                            {!isLive && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null)
                                  setDeleteTarget(u)
                                }}
                                className="flex w-full rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                Delete Demo User
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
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
            <option value={6}>6 / page</option>
            <option value={10}>10 / page</option>
            <option value={15}>15 / page</option>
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

      {profileUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="User Profile"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-base font-bold text-ink">
                {profileUser.name}
              </h3>
              <button
                type="button"
                onClick={() => setProfileUser(null)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2 text-xs">
              {[
                ['User ID', profileUser.id],
                [isLive ? 'Email' : 'Email (Demo)', profileUser.email],
                ['Account Type', profileUser.accountType],
                ['Role', profileUser.role],
                ['Status', profileUser.status],
                ['Joined', profileUser.joinedDate],
                ['Last Active', profileUser.lastActive],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="flex justify-between rounded-xl bg-slate-50 px-3 py-2"
                >
                  <span className="text-slate-500">{k}</span>
                  <span className="font-semibold text-ink">{v}</span>
                </div>
              ))}
              {isLive && (
                <div className="rounded-xl border border-slate-100 px-3 py-2">
                  <p className="mb-1 font-semibold text-slate-600">Recent activity</p>
                  {activity && (
                    <p className="mb-1 text-xs text-slate-500">
                      {activity.teamCount} team{activity.teamCount === 1 ? '' : 's'} ·{' '}
                      {activity.executionCount} execution{activity.executionCount === 1 ? '' : 's'}
                      {activity.scope === 'managedTeams' && ' (limited to teams you manage)'}
                    </p>
                  )}
                  {activityError ? (
                    <p className="text-red-600">{activityError}</p>
                  ) : !activity ? (
                    <p className="text-slate-400">Loading...</p>
                  ) : activity.recentEvents.length === 0 ? (
                    <p className="text-slate-400">
                      {activity.scope === 'managedTeams'
                        ? 'No activity in teams you manage.'
                        : 'No recent activity.'}
                    </p>
                  ) : (
                    <ul className="space-y-1">
                      {activity.recentEvents.slice(0, 6).map((ev) => (
                        <li key={ev.id} className="flex justify-between gap-2">
                          <span className="font-mono text-xs text-slate-600">{ev.action}</span>
                          <span className="text-slate-400">
                            {new Date(ev.createdAt).toLocaleDateString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {editUserTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={isLive ? 'Edit User' : 'Edit Demo User'}
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="font-display text-base font-bold text-ink">
              Edit {isLive ? editUserTarget.name : editUserTarget.id}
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
                  onChange={(e) => setEditRole(e.target.value)}
                  disabled={isLive}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 disabled:bg-slate-50"
                >
                  {isLive && <option value={editRole}>{editRole}</option>}
                  <option value="Owner">Owner</option>
                  <option value="Admin">Admin</option>
                  <option value="Developer">Developer</option>
                  <option value="Viewer">Viewer</option>
                  <option value="Customer">Customer</option>
                  <option value="Collaborator">Collaborator</option>
                </select>
                {isLive && (
                  <p className="mt-1 text-xs text-slate-500">
                    Roles belong to team memberships. Change them on the Team page.
                  </p>
                )}
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditUserTarget(null)}
                className="h-8 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={async () => {
                  if (isLive) {
                    const result = await adminUpdateUser(editUserTarget.id, {
                      name: editName.trim() || editUserTarget.name,
                    })
                    onFeedback?.(result.message, result.ok)
                    setEditUserTarget(null)
                    return
                  }
                  updateUser(editUserTarget.id, {
                    name: editName.trim() || editUserTarget.name,
                    role: editRole,
                  })
                  onFeedback?.(`Updated demo user ${editUserTarget.id}.`)
                  setEditUserTarget(null)
                }}
                className="h-8 rounded-xl bg-forge px-3 text-xs text-on-primary cursor-pointer"
              >
                Save
              </Button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Delete Demo User"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="font-display text-base font-bold text-ink">
              Delete {deleteTarget.name}?
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              Removes this local demonstration user record. No real account
              deletion occurs.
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
                onClick={() => {
                  deleteUser(deleteTarget.id)
                  onFeedback?.(`Removed demo user ${deleteTarget.name}.`)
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
