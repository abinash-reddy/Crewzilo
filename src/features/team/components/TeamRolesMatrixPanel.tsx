import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  Crown,
  Eye,
  Plus,
  Shield,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  HIGH_PRIVILEGE_PERMISSIONS,
  TEAM_PERMISSIONS_LIST,
} from '@/features/team/data/mockTeamData'
import { useTeamStore } from '@/features/team/store/useTeamStore'

interface TeamRolesMatrixPanelProps {
  onFeedback?: (msg: string, ok?: boolean) => void
}

export function TeamRolesMatrixPanel({ onFeedback }: TeamRolesMatrixPanelProps) {
  const {
    roles,
    members,
    toggleRolePermission,
    createCustomRole,
    duplicateRole,
    deleteCustomRole,
  } = useTeamStore()

  const [createOpen, setCreateOpen] = useState(false)
  const [roleName, setRoleName] = useState('')
  const [roleDesc, setRoleDesc] = useState('')
  const [selectedPerms, setSelectedPerms] = useState<string[]>([
    'View Agents',
    'View Workflows',
    'View Analytics',
  ])
  const [pendingHighPriv, setPendingHighPriv] = useState<{
    roleId: string
    roleName: string
    permission: string
  } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)

  const getRoleIcon = (name: string) => {
    if (name === 'Owner') return <Crown className="h-4 w-4 text-amber-500" />
    if (name === 'Admin') return <ShieldCheck className="h-4 w-4 text-forge" />
    if (name === 'Developer') return <Code2 className="h-4 w-4 text-sky-600" />
    if (name === 'Collaborator') return <Users className="h-4 w-4 text-forge-bright" />
    if (name === 'Viewer') return <Eye className="h-4 w-4 text-slate-600" />
    return <Shield className="h-4 w-4 text-forge" />
  }

  const handleTogglePermission = (roleId: string, roleLabel: string, permission: string) => {
    const role = roles.find((r) => r.id === roleId)
    if (!role || role.name === 'Owner') return

    const isEnabling = !role.permissions.includes(permission)
    if (isEnabling && HIGH_PRIVILEGE_PERMISSIONS.includes(permission)) {
      setPendingHighPriv({ roleId, roleName: roleLabel, permission })
      return
    }
    toggleRolePermission(roleId, permission)
    onFeedback?.(
      `${isEnabling ? 'Enabled' : 'Disabled'} "${permission}" for ${roleLabel} (demo).`
    )
  }

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!roleName.trim()) return
    createCustomRole(roleName.trim(), roleDesc.trim() || 'Custom team role', selectedPerms)
    onFeedback?.(`Created custom role "${roleName.trim()}" (demo).`)
    setRoleName('')
    setRoleDesc('')
    setSelectedPerms(['View Agents', 'View Workflows', 'View Analytics'])
    setCreateOpen(false)
  }

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">
              Roles & Permissions Matrix
            </h2>
            <p className="text-sm text-slate-500">
              Configure built-in and custom role permissions across your team (local demo state).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/app/settings"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-xs font-medium text-ink hover:border-forge/40 hover:text-forge"
            >
              <Shield className="h-3.5 w-3.5" />
              Security Center
            </Link>
            <Button
              size="sm"
              onClick={() => setCreateOpen(true)}
              className="h-9 rounded-xl bg-forge px-3.5 text-xs font-semibold text-on-primary hover:bg-forge-deep"
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Create Custom Role
            </Button>
          </div>
        </div>

        {/* Role Cards */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {roles.map((role) => {
            const count = members.filter((m) => m.role === role.name).length
            return (
              <div
                key={role.id}
                className="flex flex-col justify-between rounded-xl border border-line bg-bg p-3.5 transition-colors hover:border-forge/30"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white shadow-2xs ring-1 ring-line">
                        {getRoleIcon(role.name)}
                      </span>
                      <span className="font-display text-sm font-bold text-ink">
                        {role.name}
                      </span>
                    </div>
                    <Badge
                      variant={role.isBuiltIn ? 'slate' : 'violet'}
                      className={
                        role.isBuiltIn
                          ? 'border border-slate-200 bg-white text-xs text-slate-600'
                          : 'border border-forge/30 bg-mint text-xs text-forge'
                      }
                    >
                      {role.isBuiltIn ? 'Built-in' : 'Custom'}
                    </Badge>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-500">
                    {role.description}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-xs">
                  <span className="font-medium text-slate-600">
                    {count} {count === 1 ? 'member' : 'members'} · {role.permissions.length} perms
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Duplicate role"
                      onClick={() => {
                        duplicateRole(role.id)
                        onFeedback?.(`Duplicated "${role.name}" as custom role (demo).`)
                      }}
                      className="rounded-md p-1 text-slate-400 hover:bg-white hover:text-forge"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {!role.isBuiltIn && (
                      <button
                        type="button"
                        title="Delete custom role"
                        onClick={() => setDeleteTarget({ id: role.id, name: role.name })}
                        className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* 12-Row Permissions Matrix */}
      <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-ink">
              Permissions Matrix ({TEAM_PERMISSIONS_LIST.length} Capabilities)
            </h3>
            <p className="text-xs text-slate-500">
              Owner permissions are locked to full access. High-privilege permissions trigger a confirmation prompt.
            </p>
          </div>
          <Badge className="bg-amber-50 text-amber-700 hover:bg-amber-50">
            <AlertTriangle className="mr-1 h-3 w-3" />
            High-Privilege Guard Active
          </Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-bg text-slate-600">
                <th className="rounded-tl-xl px-4 py-3 font-semibold">Permission</th>
                {roles.map((role, idx) => (
                  <th
                    key={role.id}
                    className={`px-3 py-3 text-center font-semibold ${
                      idx === roles.length - 1 ? 'rounded-tr-xl' : ''
                    }`}
                  >
                    {role.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {TEAM_PERMISSIONS_LIST.map((permission) => {
                const isHighPriv = HIGH_PRIVILEGE_PERMISSIONS.includes(permission)
                return (
                  <tr key={permission} className="hover:bg-bg">
                    <td className="px-4 py-3 font-medium text-ink">
                      <div className="flex items-center gap-2">
                        <span>{permission}</span>
                        {isHighPriv && (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
                            Sensitive
                          </span>
                        )}
                      </div>
                    </td>
                    {roles.map((role) => {
                      const enabled = role.permissions.includes(permission)
                      const locked = role.name === 'Owner'
                      return (
                        <td key={role.id} className="px-3 py-3 text-center">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() =>
                              handleTogglePermission(role.id, role.name, permission)
                            }
                            aria-label={`${role.name} ${permission}`}
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-md border transition-colors ${
                              enabled
                                ? 'border-forge bg-forge text-on-primary'
                                : 'border-line bg-white text-transparent hover:border-forge/40'
                            } ${locked ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'}`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Custom Role Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-line bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-ink">
                Create Custom Role (Demo)
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Role Name
                </label>
                <input
                  type="text"
                  required
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                  placeholder="e.g. Release Manager"
                  className="h-9 w-full rounded-xl border border-line px-3 text-sm outline-none focus:border-forge"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Description
                </label>
                <input
                  type="text"
                  value={roleDesc}
                  onChange={(e) => setRoleDesc(e.target.value)}
                  placeholder="Describe what this role can manage"
                  className="h-9 w-full rounded-xl border border-line px-3 text-sm outline-none focus:border-forge"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  Initial Permissions
                </label>
                <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto rounded-xl border border-line p-3">
                  {TEAM_PERMISSIONS_LIST.map((perm) => {
                    const checked = selectedPerms.includes(perm)
                    return (
                      <label
                        key={perm}
                        className="flex cursor-pointer items-center gap-2 text-xs text-slate-700"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedPerms((prev) =>
                              checked ? prev.filter((p) => p !== perm) : [...prev, perm]
                            )
                          }
                          className="accent-forge"
                        />
                        <span>{perm}</span>
                      </label>
                    )
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border-line"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="rounded-xl bg-forge text-on-primary hover:bg-forge-deep"
                >
                  Create Role
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* High Privilege Warning Modal */}
      {pendingHighPriv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-ink">
                  Grant High-Privilege Permission?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  You are enabling <span className="font-semibold">{pendingHighPriv.permission}</span>{' '}
                  for the <span className="font-semibold">{pendingHighPriv.roleName}</span> role.
                  In production, this grants sensitive administrative access.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setPendingHighPriv(null)}
                className="rounded-xl border-line"
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  toggleRolePermission(pendingHighPriv.roleId, pendingHighPriv.permission)
                  onFeedback?.(
                    `Enabled "${pendingHighPriv.permission}" for ${pendingHighPriv.roleName} (demo).`
                  )
                  setPendingHighPriv(null)
                }}
                className="rounded-xl bg-amber-600 text-white hover:bg-amber-700"
              >
                Confirm Grant (Demo)
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Custom Role Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-xl">
            <h3 className="font-display text-base font-bold text-ink">
              Delete Custom Role?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Remove <span className="font-semibold">{deleteTarget.name}</span> from custom roles?
              Members using this role will need reassignment in a live environment.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border-line"
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  deleteCustomRole(deleteTarget.id)
                  onFeedback?.(`Deleted custom role "${deleteTarget.name}" (demo).`)
                  setDeleteTarget(null)
                }}
                className="rounded-xl bg-red-600 text-white hover:bg-red-700"
              >
                Delete Role
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
