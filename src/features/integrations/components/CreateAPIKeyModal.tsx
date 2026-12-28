import { useState } from 'react'
import { CheckCircle2, KeyRound, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useIntegrationsStore } from '@/features/integrations/store/useIntegrationsStore'
import type {
  APIKeyEnvironment,
  DemoAPIKey,
} from '@/features/integrations/types/integrationsTypes'

interface CreateAPIKeyModalProps {
  open: boolean
  onClose: () => void
}

export function CreateAPIKeyModal({ open, onClose }: CreateAPIKeyModalProps) {
  const createDemoKey = useIntegrationsStore((s) => s.createDemoKey)

  const [name, setName] = useState('')
  const [environment, setEnvironment] =
    useState<APIKeyEnvironment>('Development')
  const [scope, setScope] = useState('agents:read, executions:run')
  const [expiry, setExpiry] = useState('90 days')
  const [createdKey, setCreatedKey] = useState<DemoAPIKey | null>(null)

  if (!open) return null

  const handleCreate = () => {
    const res = createDemoKey({
      name: name.trim() || `${environment} Demo Key`,
      environment,
      scope,
      expiry,
    })
    setCreatedKey(res)
  }

  const handleClose = () => {
    setName('')
    setCreatedKey(null)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Create Simulated API Key"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-forge" />
            <h3 className="font-display text-base font-bold text-ink">
              Create Demo API Key
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {createdKey ? (
          <div className="mt-5 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-forge-bright">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h4 className="mt-3 font-display text-base font-bold text-ink">
              Simulated Key Created
            </h4>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              This is a simulated placeholder key (
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">
                {createdKey.maskedPreview}
              </code>
              ). It is stored only in memory for UI preview and{' '}
              <strong>cannot authenticate real requests</strong>.
            </p>
            <Button size="sm" onClick={handleClose} className="mt-5 w-full">
              Done
            </Button>
          </div>
        ) : (
          <div className="mt-4 space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold text-ink">
                Key Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Staging Sandbox Key"
                className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 outline-none focus:border-forge"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-ink">
                  Environment
                </label>
                <select
                  value={environment}
                  onChange={(e) =>
                    setEnvironment(e.target.value as APIKeyEnvironment)
                  }
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5"
                >
                  <option value="Development">Development</option>
                  <option value="Testing">Testing</option>
                  <option value="Production">Production</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-ink">
                  Expiry
                </label>
                <select
                  value={expiry}
                  onChange={(e) => setExpiry(e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5"
                >
                  <option value="30 days">30 days</option>
                  <option value="90 days">90 days</option>
                  <option value="No expiry">No expiry</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-ink">
                Scope (Demo)
              </label>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5"
              >
                <option value="agents:read, executions:run">
                  agents:read, executions:run
                </option>
                <option value="agents:read">agents:read (Read-only)</option>
                <option value="full-sandbox (demo)">full-sandbox (demo)</option>
              </select>
            </div>

            <p className="text-xs text-slate-400">
              No real secrets are generated or saved to localStorage.
            </p>

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" size="sm" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleCreate}
                className="bg-gradient-to-r from-forge to-forge-deep"
              >
                Create Demo Key
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
