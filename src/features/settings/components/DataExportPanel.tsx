import { brand } from '@/config/brand'
import { Download, FileJson } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSettingsStore } from '@/features/settings/store/useSettingsStore'

interface DataExportPanelProps {
  onFeedback: (msg: string) => void
}

export function DataExportPanel({ onFeedback }: DataExportPanelProps) {
  const { profile, account, preferences, privacy, currentPlan } = useSettingsStore()

  const handleDownloadJson = () => {
    // Only include non-sensitive demo data; never include passwords, secrets, or credentials
    const payload = {
      exportedAt: new Date().toISOString(),
      note: `${brand.name} frontend demo data export. Contains no passwords, API secrets, or payment credentials.`,
      profile,
      account,
      preferences,
      privacy,
      currentPlan,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `agentforge-demo-export-${profile.username || 'developer'}.json`
    a.click()
    URL.revokeObjectURL(url)
    onFeedback('Downloaded local demo JSON export (non-sensitive fields only).')
  }

  return (
    <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mint text-forge">
            <FileJson className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-display text-base font-bold text-ink">
              Export Demo Account Data (JSON)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Generate and download a local JSON snapshot of your demo profile,
              preferences, and privacy settings. Passwords and secrets are excluded.
            </p>
          </div>
        </div>

        <Button
          type="button"
          onClick={handleDownloadJson}
          className="h-9 rounded-xl bg-forge px-4 text-xs font-semibold text-on-primary hover:bg-forge-deep"
        >
          <Download className="mr-1.5 h-3.5 w-3.5" />
          Download JSON Export
        </Button>
      </div>
    </div>
  )
}
