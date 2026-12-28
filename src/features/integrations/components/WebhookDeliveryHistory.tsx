import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useIntegrationsStore } from '@/features/integrations/store/useIntegrationsStore'

export function WebhookDeliveryHistory({
  open,
  webhookId,
  onClose,
}: {
  open: boolean
  webhookId: string | null
  onClose: () => void
}) {
  const deliveryLogs = useIntegrationsStore((s) => s.deliveryLogs)

  if (!open) return null

  const filtered = webhookId
    ? deliveryLogs.filter((l) => l.webhookId === webhookId)
    : deliveryLogs

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Webhook Delivery History (Demo)"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-display text-base font-bold text-ink">
            Simulated Delivery History
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close delivery history"
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 max-h-64 space-y-2.5 overflow-y-auto text-xs">
          {filtered.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-slate-400">
              No simulated deliveries yet. Click “Test” on a webhook to
              generate a local mock delivery.
            </p>
          ) : (
            filtered.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-ink">
                    {log.event}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-forge-bright">
                    {log.statusCode} OK · {log.durationMs}ms
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{log.note}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {log.timestamp}
                </p>
              </div>
            ))
          )}
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={onClose}
          className="mt-4 w-full"
        >
          Close
        </Button>
      </div>
    </div>
  )
}
