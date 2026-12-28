import { useState } from 'react'
import {
  BookOpen,
  CheckCircle2,
  Flame,
  GitBranch,
  HardDrive,
  Link2,
  MessageSquare,
  Zap,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSettingsStore } from '@/features/settings/store/useSettingsStore'
import type { DemoIntegration } from '@/features/settings/types/settingsTypes'

interface IntegrationCardProps {
  integration: DemoIntegration
  onRequestToggle: (integration: DemoIntegration) => void
}

function getAppIcon(name: DemoIntegration['name']) {
  switch (name) {
    case 'GitHub':
      return <GitBranch className="h-5 w-5 text-ink" />
    case 'Google Drive':
      return <HardDrive className="h-5 w-5 text-sky-600" />
    case 'Slack':
      return <MessageSquare className="h-5 w-5 text-forge" />
    case 'Notion':
      return <BookOpen className="h-5 w-5 text-slate-700" />
    case 'Firebase':
      return <Flame className="h-5 w-5 text-amber-500" />
    case 'Zapier':
      return <Zap className="h-5 w-5 text-orange-500" />
  }
}

export function IntegrationCard({
  integration,
  onRequestToggle,
}: IntegrationCardProps) {
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5 shadow-xs transition-all hover:border-forge/35">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-bg">
            {getAppIcon(integration.name)}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              integration.connected
                ? 'bg-emerald-50 text-forge-bright'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            {integration.connected && <CheckCircle2 className="h-3 w-3" />}
            {integration.connected ? 'Connected (Demo)' : 'Disconnected'}
          </span>
        </div>

        <h3 className="mt-3 font-display text-base font-bold text-ink">
          {integration.name}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          {integration.description}
        </p>
      </div>

      <div className="mt-4 border-t border-line pt-3">
        <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
          <span>{integration.connectedAccountPlaceholder || 'No demo account linked'}</span>
          <span>{integration.lastSynced}</span>
        </div>
        <Button
          type="button"
          variant={integration.connected ? 'outline' : 'default'}
          onClick={() => onRequestToggle(integration)}
          className={
            integration.connected
              ? 'h-9 w-full rounded-xl border-line text-xs font-semibold text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-red-600'
              : 'h-9 w-full rounded-xl bg-forge text-xs font-semibold text-on-primary hover:bg-forge-deep'
          }
        >
          {integration.connected ? 'Disconnect (Demo)' : 'Connect (Demo)'}
        </Button>
      </div>
    </div>
  )
}

export function IntegrationsPanel({
  onFeedback,
}: {
  onFeedback: (msg: string) => void
}) {
  const { integrations, toggleIntegration } = useSettingsStore()
  const [confirmDisconnect, setConfirmDisconnect] = useState<DemoIntegration | null>(null)

  const handleRequestToggle = (item: DemoIntegration) => {
    if (item.connected) {
      setConfirmDisconnect(item)
      return
    }
    toggleIntegration(item.id)
    onFeedback(`Simulated connection to ${item.name} (no real OAuth tokens used).`)
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-forge" />
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                Connected Applications (Frontend Simulation)
              </h2>
              <p className="text-xs text-slate-500">
                Simulated integration toggles. No OAuth tokens or external credentials are requested or stored.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-mint px-3 py-1 text-xs font-semibold text-forge">
            {integrations.filter((i) => i.connected).length} / {integrations.length} Connected
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {integrations.map((item) => (
          <IntegrationCard
            key={item.id}
            integration={item}
            onRequestToggle={handleRequestToggle}
          />
        ))}
      </div>

      {confirmDisconnect && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-xl">
            <h3 className="font-display text-base font-bold text-ink">
              Disconnect {confirmDisconnect.name} (Demo)?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              This will mark {confirmDisconnect.name} as disconnected in your local demo
              preferences. No external service tokens exist.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmDisconnect(null)}
                className="h-9 rounded-xl border-line text-xs"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => {
                  toggleIntegration(confirmDisconnect.id)
                  onFeedback(`Disconnected ${confirmDisconnect.name} (demo).`)
                  setConfirmDisconnect(null)
                }}
                className="h-9 rounded-xl bg-red-600 text-xs text-white hover:bg-red-700"
              >
                Disconnect
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
