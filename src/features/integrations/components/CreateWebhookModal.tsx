import { useEffect, useState } from 'react'
import { Webhook, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { WEBHOOK_EVENT_OPTIONS } from '@/features/integrations/data/mockWebhookData'
import { useIntegrationsStore } from '@/features/integrations/store/useIntegrationsStore'
import type {
  WebhookRecord,
  WebhookStatus,
} from '@/features/integrations/types/integrationsTypes'

interface CreateWebhookModalProps {
  open: boolean
  editingWebhook: WebhookRecord | null
  onClose: () => void
}

export function CreateWebhookModal({
  open,
  editingWebhook,
  onClose,
}: CreateWebhookModalProps) {
  const createWebhook = useIntegrationsStore((s) => s.createWebhook)
  const updateWebhook = useIntegrationsStore((s) => s.updateWebhook)

  const [name, setName] = useState('')
  const [event, setEvent] = useState(WEBHOOK_EVENT_OPTIONS[3])
  const [url, setUrl] = useState('https://example.invalid/webhook/custom')
  const [status, setStatus] = useState<WebhookStatus>('Active')

  useEffect(() => {
    if (editingWebhook) {
      setName(editingWebhook.name)
      setEvent(editingWebhook.event)
      setUrl(editingWebhook.destinationUrl)
      setStatus(editingWebhook.status)
    } else {
      setName('')
      setEvent(WEBHOOK_EVENT_OPTIONS[3])
      setUrl('https://example.invalid/webhook/custom')
      setStatus('Active')
    }
  }, [editingWebhook, open])

  if (!open) return null

  const handleSave = () => {
    if (editingWebhook) {
      updateWebhook(editingWebhook.id, {
        name: name.trim() || editingWebhook.name,
        event,
        destinationUrl: url.trim() || 'https://example.invalid/webhook/custom',
        status,
      })
    } else {
      createWebhook({
        name: name.trim() || 'Custom Webhook',
        event,
        destinationUrl: url,
        status,
      })
    }
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={editingWebhook ? 'Edit Webhook' : 'Create Webhook'}
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Webhook className="h-4 w-4 text-forge" />
            <h3 className="font-display text-base font-bold text-ink">
              {editingWebhook ? 'Edit Demo Webhook' : 'New Demo Webhook'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close webhook modal"
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-ink">
              Webhook Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Execution Alert Hook"
              className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 outline-none focus:border-forge"
            />
          </div>

          <div>
            <label className="block font-semibold text-ink">
              Event Type
            </label>
            <select
              value={event}
              onChange={(e) => setEvent(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5"
            >
              {WEBHOOK_EVENT_OPTIONS.map((ev) => (
                <option key={ev} value={ev}>
                  {ev}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-ink">
              Destination URL (Example Only)
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 font-mono text-xs outline-none focus:border-forge"
            />
          </div>

          <div>
            <label className="block font-semibold text-ink">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as WebhookStatus)}
              className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5"
            >
              <option value="Active">Active</option>
              <option value="Paused">Paused</option>
              <option value="Failed">Failed</option>
            </select>
          </div>

          <p className="text-xs text-slate-400">
            Simulated webhooks use example.invalid URLs and never dispatch real
            HTTP requests.
          </p>

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              className="bg-gradient-to-r from-forge to-forge-deep"
            >
              {editingWebhook ? 'Save Changes' : 'Create Webhook'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
