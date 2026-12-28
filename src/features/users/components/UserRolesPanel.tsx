import { useState } from 'react'
import { Check, Copy, Minus, Plus, Shield, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { USER_PERMISSION_CATEGORIES } from '@/features/users/data/mockUserManagementData'
import { useUserManagementStore } from '@/features/users/store/useUserManagementStore'
import { cn } from '@/lib/utils'

export function UserRolesPanel({
  onFeedback,
}: {
  onFeedback?: (msg: string) => void
}) {
  const roles = useUserManagementStore((s) => s.roles)
  const toggleRolePermission = useUserManagementStore(
    (s) => s.toggleRolePermission
  )
  const createRole = useUserManagementStore((s) => s.createRole)
  const duplicateRole = useUserManagementStore((s) => s.duplicateRole)
  const deleteCustomRole = useUserManagementStore((s) => s.deleteCustomRole)

  const [createOpen, setCreateOpen] = useState(false)
  const [roleName, setRoleName] = useState('')
  const [roleDesc, setRoleDesc] = useState('')

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!roleName.trim()) return
    createRole(
      roleName.trim(),
      roleDesc.trim() || 'Custom demonstration role.',
      ['View Agents', 'View Analytics']
    )
    onFeedback?.(`Created custom demo role "${roleName.trim()}".`)
    setRoleName('')
    setRoleDesc('')
    setCreateOpen(false)
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
              <Shield className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                Access & Roles (UI Simulation)
              </h2>
              <p className="text-xs text-slate-500">
                Frontend permission preview — not real authorization
                enforcement.
              </p>
            </div>
          </div>

          <Button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-8 rounded-xl bg-forge px-3 text-xs font-semibold text-on-primary cursor-pointer"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Create Custom Role
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {roles.map((role) => (
            <div
              key={role.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 text-xs"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-ink">
                    {role.name}
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-forge shadow-2xs">
                    {role.userCount} users
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {role.description}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-slate-200/60 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    duplicateRole(role.id)
                    onFeedback?.(`Duplicated demo role "${role.name}".`)
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 hover:text-forge cursor-pointer"
                >
                  <Copy className="h-3 w-3" />
                  Duplicate
                </button>
                {!role.isBuiltIn && (
                  <button
                    type="button"
                    onClick={() => {
                      deleteCustomRole(role.id)
                      onFeedback?.(`Deleted custom role "${role.name}".`)
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 py-1 text-xs font-medium text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
        <h3 className="mb-3 font-display text-base font-bold text-ink">
          Role Permissions Matrix (Demo)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
                <th className="py-2 pr-3">Permission</th>
                {roles.map((r) => (
                  <th key={r.id} className="px-2 py-2 text-center">
                    {r.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {USER_PERMISSION_CATEGORIES.map((perm) => (
                <tr key={perm} className="hover:bg-slate-50/60">
                  <td className="py-2 pr-3 font-medium text-ink">
                    {perm}
                  </td>
                  {roles.map((r) => {
                    const allowed = r.permissions.includes(perm)
                    const isOwner = r.name === 'Owner'
                    return (
                      <td key={r.id} className="px-2 py-2 text-center">
                        <button
                          type="button"
                          disabled={isOwner}
                          onClick={() => {
                            toggleRolePermission(r.id, perm)
                            onFeedback?.(
                              `Updated "${perm}" for ${r.name} (Demo).`
                            )
                          }}
                          className={cn(
                            'mx-auto flex h-6 w-6 items-center justify-center rounded-full',
                            isOwner ? 'cursor-default' : 'cursor-pointer',
                            allowed
                              ? 'bg-emerald-50 text-forge-bright'
                              : 'bg-slate-100 text-slate-400'
                          )}
                        >
                          {allowed ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Minus className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Create Custom Role"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-base font-bold text-ink">
                Create Custom Demo Role
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Role Name *
                </label>
                <input
                  type="text"
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                  placeholder="e.g. Support Lead"
                  className="h-9 w-full rounded-xl border border-slate-200 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Description
                </label>
                <input
                  type="text"
                  value={roleDesc}
                  onChange={(e) => setRoleDesc(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 px-3"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateOpen(false)}
                  className="h-8 rounded-xl text-xs cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="h-8 rounded-xl bg-forge px-3 text-xs text-on-primary cursor-pointer"
                >
                  Create Role
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
