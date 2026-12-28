import { CheckCircle2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { IntegrationApp } from '@/features/integrations/types/integrationsTypes'

interface IntegrationDetailsModalProps {
  integration: IntegrationApp | null
  onClose: () => void
  onToggleConnect: (id: string) => void
}

export function IntegrationDetailsModal({
  integration,
  onClose,
  onToggleConnect,
}: IntegrationDetailsModalProps) {
  if (!integration) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`${integration.name} Integration`}
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-display text-base font-bold text-ink">
            {integration.name} (Demo Integration)
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close integration details"
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          {integration.description}
        </p>

        <div className="mt-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Planned Capabilities
          </p>
          {integration.capabilities.map((cap) => (
            <div
              key={cap}
              className="flex items-center gap-2 text-xs text-slate-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-forge-bright" />
              <span>{cap}</span>
            </div>
          ))}
        </div>

        <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
          Demo state only. No real OAuth flow or third-party account credentials
          are collected.
        </p>

        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button
            size="sm"
            onClick={() => {
              onToggleConnect(integration.id)
              onClose()
            }}
          >
            {integration.connected
              ? 'Disconnect (Demo)'
              : 'Connect (Demo)'}
          </Button>
        </div>
      </div>
    </div>
  )
}
