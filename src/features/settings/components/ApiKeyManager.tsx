import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Ban,
  Copy,
  ExternalLink,
  KeyRound,
  Plus,
  Shield,
  Sliders,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSettingsStore } from '@/features/settings/store/useSettingsStore'
import type { DemoApiKey } from '@/features/settings/types/settingsTypes'

interface ApiKeyManagerProps {
  onFeedback: (msg: string) => void
}

const AVAILABLE_SCOPES = [
  'agents:read',
  'agents:write',
  'executions:write',
  'workflows:write',
  'c402:read',
]

export function ApiKeyManager({ onFeedback }: ApiKeyManagerProps) {
  const { apiKeys, createDemoApiKey, updateApiKeyScopes, revokeApiKey } =
    useSettingsStore()

  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newEnv, setNewEnv] = useState<DemoApiKey['environment']>('Development')
  const [newScopes, setNewScopes] = useState<string[]>(['agents:read'])

  const [editingKey, setEditingKey] = useState<DemoApiKey | null>(null)
  const [editScopes, setEditScopes] = useState<string[]>([])

  const activeCount = apiKeys.filter((k) => k.status === 'Active').length

  const handleCopyPlaceholder = async (masked: string) => {
    try {
      await navigator.clipboard.writeText(masked)
    } catch {
      // Ignore clipboard error
    }
    onFeedback(`Copied masked demo placeholder "${masked}" (not a real secret).`)
  }

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) return
    createDemoApiKey(newName.trim(), newEnv, newScopes)
    onFeedback(
      `Created simulated demo key "${newName.trim()}". It cannot authenticate real API calls.`
    )
    setNewName('')
    setNewScopes(['agents:read'])
    setCreateOpen(false)
  }

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Active Demo Keys</p>
          <p className="mt-1 font-display text-2xl font-bold text-ink">
            {activeCount}
          </p>
          <p className="mt-0.5 text-xs text-forge-bright">
            {apiKeys.length} total simulated records
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">API Usage (Demo)</p>
          <p className="mt-1 font-display text-2xl font-bold text-ink">1.24M</p>
          <p className="mt-0.5 text-xs text-slate-500">Avg latency: 420 ms</p>
        </div>
        <div className="flex flex-col justify-between rounded-2xl border border-line bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Related Portals</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link
              to="/dev/integrations"
              className="inline-flex items-center gap-1 rounded-lg bg-mint px-2.5 py-1 text-xs font-semibold text-forge"
            >
              API & Integrations
              <ExternalLink className="h-3 w-3" />
            </Link>
            <Link
              to="/app/settings"
              className="inline-flex items-center gap-1 rounded-lg bg-bg px-2.5 py-1 text-xs font-semibold text-ink"
            >
              <Shield className="h-3 w-3" />
              Security Center
            </Link>
          </div>
        </div>
      </div>

      {/* Keys Table */}
      <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-forge" />
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                API & Access Keys (Demo Placeholders)
              </h2>
              <p className="text-xs text-slate-500">
                Masked placeholders only. Real API credentials are never generated or stored.
              </p>
            </div>
          </div>
          <Button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-9 rounded-xl bg-forge px-3.5 text-xs font-semibold text-on-primary hover:bg-forge-deep"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Create Demo Key
          </Button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-line text-slate-500">
                <th className="pb-2.5 font-semibold">Key Name</th>
                <th className="pb-2.5 font-semibold">Masked Placeholder</th>
                <th className="pb-2.5 font-semibold">Scopes</th>
                <th className="pb-2.5 font-semibold">Created / Last Used</th>
                <th className="pb-2.5 font-semibold">Status</th>
                <th className="pb-2.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {apiKeys.map((k) => (
                <tr key={k.id} className="hover:bg-bg">
                  <td className="py-3 font-semibold text-ink">
                    {k.name}
                    <span className="ml-2 rounded-md bg-bg px-1.5 py-0.5 text-xs font-medium text-slate-600">
                      {k.environment}
                    </span>
                  </td>
                  <td className="py-3 font-mono text-xs text-slate-600">
                    {k.maskedValue}
                  </td>
                  <td className="py-3">
                    <div className="flex flex-wrap gap-1">
                      {k.scopes.map((s) => (
                        <span
                          key={s}
                          className="rounded-md bg-mint/70 px-1.5 py-0.5 text-xs font-medium text-forge-deep"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 text-slate-500">
                    {k.createdAt} · {k.lastUsed}
                  </td>
                  <td className="py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        k.status === 'Active'
                          ? 'bg-emerald-50 text-forge-bright'
                          : 'bg-red-50 text-red-600'
                      }`}
                    >
                      {k.status}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        title="Copy masked placeholder"
                        onClick={() => handleCopyPlaceholder(k.maskedValue)}
                        className="rounded-lg border border-line p-1.5 text-slate-600 hover:text-forge"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Edit scopes"
                        onClick={() => {
                          setEditingKey(k)
                          setEditScopes(k.scopes)
                        }}
                        className="rounded-lg border border-line p-1.5 text-slate-600 hover:text-forge"
                      >
                        <Sliders className="h-3.5 w-3.5" />
                      </button>
                      {k.status === 'Active' && (
                        <button
                          type="button"
                          title="Revoke demo key"
                          onClick={() => {
                            revokeApiKey(k.id)
                            onFeedback(`Revoked demo key "${k.name}".`)
                          }}
                          className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                        >
                          <Ban className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Demo Key Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-ink">
                Create Demo API Key
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Key Name
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Research Pipeline Runner"
                  className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-forge"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Environment
                </label>
                <select
                  value={newEnv}
                  onChange={(e) =>
                    setNewEnv(e.target.value as DemoApiKey['environment'])
                  }
                  className="h-9 w-full rounded-xl border border-line bg-white px-3 text-xs outline-none focus:border-forge"
                >
                  <option value="Development">Development</option>
                  <option value="Testing">Testing</option>
                  <option value="Production">Production</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  Permission Scopes
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {AVAILABLE_SCOPES.map((scope) => {
                    const checked = newScopes.includes(scope)
                    return (
                      <label
                        key={scope}
                        className="flex cursor-pointer items-center gap-2 text-xs text-slate-700"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setNewScopes((prev) =>
                              checked ? prev.filter((s) => s !== scope) : [...prev, scope]
                            )
                          }
                          className="accent-forge"
                        />
                        {scope}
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
                  className="h-9 rounded-xl border-line text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="h-9 rounded-xl bg-forge text-xs text-on-primary hover:bg-forge-deep"
                >
                  Create Placeholder Key
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Key Scopes Modal */}
      {editingKey && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-xl">
            <h3 className="font-display text-base font-bold text-ink">
              Edit Scopes — {editingKey.name}
            </h3>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {AVAILABLE_SCOPES.map((scope) => {
                const checked = editScopes.includes(scope)
                return (
                  <label
                    key={scope}
                    className="flex cursor-pointer items-center gap-2 text-xs text-slate-700"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setEditScopes((prev) =>
                          checked ? prev.filter((s) => s !== scope) : [...prev, scope]
                        )
                      }
                      className="accent-forge"
                    />
                    {scope}
                  </label>
                )
              })}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingKey(null)}
                className="h-9 rounded-xl border-line text-xs"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => {
                  updateApiKeyScopes(editingKey.id, editScopes)
                  onFeedback(`Updated scopes for "${editingKey.name}" (demo).`)
                  setEditingKey(null)
                }}
                className="h-9 rounded-xl bg-forge text-xs text-on-primary hover:bg-forge-deep"
              >
                Save Scopes
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
