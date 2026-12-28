import { brand } from '@/config/brand'
import { useEffect, useState } from 'react'
import { AlertTriangle, Eye, Save, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AccountDeletionModal } from '@/features/settings/components/AccountDeletionModal'
import { DataExportPanel } from '@/features/settings/components/DataExportPanel'
import { useSettingsStore } from '@/features/settings/store/useSettingsStore'
import type { DemoPrivacySettings } from '@/features/settings/types/settingsTypes'

interface PrivacySettingsProps {
  onFeedback: (msg: string) => void
}

export function PrivacySettings({ onFeedback }: PrivacySettingsProps) {
  const { privacy, savePrivacy, setAccountStatus } = useSettingsStore()
  const [draft, setDraft] = useState<DemoPrivacySettings>(privacy)
  const [modalMode, setModalMode] = useState<'delete' | 'deactivate' | null>(null)

  useEffect(() => {
    setDraft(privacy)
  }, [privacy])

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    savePrivacy(draft)
    onFeedback('Privacy preferences saved to localStorage (demo).')
  }

  const controls: {
    key: keyof DemoPrivacySettings
    title: string
    desc: string
  }[] = [
    {
      key: 'publicProfileVisible',
      title: 'Public Profile Visibility',
      desc: 'Allow marketplace visitors to view your public developer profile card.',
    },
    {
      key: 'displayEmailVisible',
      title: 'Display Email Visibility',
      desc: 'Show your demo contact email on your public developer profile.',
    },
    {
      key: 'activityVisible',
      title: 'Activity Visibility',
      desc: 'Display recent agent publishing and collaboration activity.',
    },
    {
      key: 'usageAnalytics',
      title: 'Usage Analytics Preference',
      desc: `Include simulated telemetry to improve ${brand.name} UI workflows.`,
    },
    {
      key: 'productCommunications',
      title: 'Product Communications Preference',
      desc: 'Receive simulated announcements and developer newsletter updates.',
    },
  ]

  return (
    <div className="space-y-6">
      <DataExportPanel onFeedback={onFeedback} />

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-line bg-white p-5 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-forge" />
          <h2 className="font-display text-base font-bold text-ink">
            Privacy Controls (Demo)
          </h2>
        </div>

        <div className="mt-4 space-y-3">
          {controls.map((c) => (
            <label
              key={c.key}
              className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-bg p-3.5"
            >
              <div>
                <p className="text-xs font-semibold text-ink">{c.title}</p>
                <p className="text-xs text-slate-500">{c.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={draft[c.key]}
                onChange={(e) => setDraft({ ...draft, [c.key]: e.target.checked })}
                className="h-4 w-4 accent-forge"
              />
            </label>
          ))}
        </div>

        <div className="mt-5 flex justify-end border-t border-line pt-4">
          <Button
            type="submit"
            className="h-9 rounded-xl bg-forge px-4 text-xs font-semibold text-on-primary hover:bg-forge-deep"
          >
            <Save className="mr-1.5 h-3.5 w-3.5" />
            Save Privacy Settings
          </Button>
        </div>
      </form>

      {/* Danger Zone */}
      <div className="rounded-2xl border border-red-200 bg-red-50/40 p-5 shadow-xs">
        <div className="flex items-center gap-2 text-red-700">
          <AlertTriangle className="h-4 w-4" />
          <h3 className="font-display text-base font-bold">
            Account Deactivation & Deletion (Demo Only)
          </h3>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Destructive actions require explicit confirmation and only simulate completion in
          this frontend prototype.
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => setModalMode('deactivate')}
            className="h-9 rounded-xl border-amber-300 bg-white text-xs font-semibold text-amber-800 hover:bg-amber-50"
          >
            Deactivate Account (Demo Preview)
          </Button>
          <Button
            type="button"
            onClick={() => setModalMode('delete')}
            className="h-9 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700"
          >
            <Trash2 className="mr-1.5 h-3.5 w-3.5" />
            Delete Account (Demo)
          </Button>
        </div>
      </div>

      <AccountDeletionModal
        open={modalMode !== null}
        mode={modalMode ?? 'delete'}
        onClose={() => setModalMode(null)}
        onConfirmSimulation={(mode) => {
          if (mode === 'deactivate') {
            setAccountStatus('Deactivated Preview (Demo)')
            onFeedback(
              'Simulated account deactivation preview applied (no real account affected).'
            )
          } else {
            onFeedback(
              'Simulated account deletion completed (demo only — no real account or data was deleted).'
            )
          }
        }}
      />
    </div>
  )
}
