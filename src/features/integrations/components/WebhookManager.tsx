import { useState } from 'react'
import {
  History,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
  Webhook,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CreateWebhookModal } from '@/features/integrations/components/CreateWebhookModal'
import { WebhookDeliveryHistory } from '@/features/integrations/components/WebhookDeliveryHistory'
import { useIntegrationsStore } from '@/features/integrations/store/useIntegrationsStore'
import type { WebhookRecord } from '@/features/integrations/types/integrationsTypes'
import { cn } from '@/lib/utils'

export function WebhookManager() {
  const webhooks = useIntegrationsStore((s) => s.webhooks)
  const toggleWebhookPause = useIntegrationsStore((s) => s.toggleWebhookPause)
  const deleteWebhook = useIntegrationsStore((s) => s.deleteWebhook)
  const simulateWebhookTest = useIntegrationsStore(
    (s) => s.simulateWebhookTest
  )

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<WebhookRecord | null>(null)
  const [historyWebhookId, setHistoryWebhookId] = useState<string | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [menuId, setMenuId] = useState<string | null>(null)
  const [testNotice, setTestNotice] = useState<string | null>(null)

  const handleTest = (wh: WebhookRecord) => {
    const log = simulateWebhookTest(wh.id)
    if (log) {
      setTestNotice(
        `Simulated webhook test for ${wh.event}: ${log.statusCode} OK (${log.durationMs}ms, local mock only).`
      )
    }
  }

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex items-center justify-between gap-2 pb-3">
          <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink">
            <Webhook className="h-4 w-4 text-forge" />
            Webhooks
          </span>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setEditing(null)
              setModalOpen(true)
            }}
            className="h-8 px-2.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            New Webhook
          </Button>
        </div>

        {testNotice && (
          <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-forge-bright">
            <span>{testNotice}</span>
            <button
              type="button"
              onClick={() => setTestNotice(null)}
              className="font-semibold cursor-pointer"
            >
              OK
            </button>
          </div>
        )}

        <div className="space-y-2.5">
          {webhooks.map((wh) => (
            <div
              key={wh.id}
              className="relative flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-xs font-semibold text-ink">
                  {wh.event}
                </p>
                <p className="truncate font-mono text-xs text-slate-500">
                  {wh.destinationUrl}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Last triggered: {wh.lastTriggered}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-xs font-semibold',
                    wh.status === 'Active'
                      ? 'bg-emerald-50 text-forge-bright'
                      : wh.status === 'Paused'
                        ? 'bg-slate-100 text-slate-500'
                        : 'bg-rose-50 text-rose-600'
                  )}
                >
                  {wh.status}
                </span>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setMenuId(menuId === wh.id ? null : wh.id)}
                    aria-label={`Webhook actions for ${wh.event}`}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>

                  {menuId === wh.id && (
                    <div className="absolute right-0 z-20 mt-1 w-40 rounded-xl border border-slate-200 bg-white p-1 shadow-soft">
                      <button
                        type="button"
                        onClick={() => {
                          handleTest(wh)
                          setMenuId(null)
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-forge hover:bg-emerald-50 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Simulate Test
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(wh)
                          setModalOpen(true)
                          setMenuId(null)
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          toggleWebhookPause(wh.id)
                          setMenuId(null)
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        {wh.status === 'Active' ? (
                          <>
                            <Pause className="h-3.5 w-3.5" />
                            Pause
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5" />
                            Resume
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHistoryWebhookId(wh.id)
                          setHistoryOpen(true)
                          setMenuId(null)
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <History className="h-3.5 w-3.5" />
                        Delivery History
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteWebhook(wh.id)
                          setMenuId(null)
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <CreateWebhookModal
        open={modalOpen}
        editingWebhook={editing}
        onClose={() => {
          setModalOpen(false)
          setEditing(null)
        }}
      />

      <WebhookDeliveryHistory
        open={historyOpen}
        webhookId={historyWebhookId}
        onClose={() => setHistoryOpen(false)}
      />
    </div>
  )
}
