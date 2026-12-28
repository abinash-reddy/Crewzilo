import { useState } from 'react'
import { Check, Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useWalletStore } from '@/features/wallet/store/useWalletStore'
import type {
  PayoutFrequencyOption,
  PayoutThresholdOption,
} from '@/features/wallet/types/walletTypes'
import { cn } from '@/lib/utils'

export function PayoutConfiguration({
  onSavedToast,
}: {
  onSavedToast: (msg: string) => void
}) {
  const payoutSettings = useWalletStore((s) => s.payoutSettings)
  const updatePayoutSettings = useWalletStore((s) => s.updatePayoutSettings)

  const [localSettings, setLocalSettings] = useState(payoutSettings)
  const [savedJustNow, setSavedJustNow] = useState(false)

  const handleSave = () => {
    updatePayoutSettings(localSettings)
    setSavedJustNow(true)
    onSavedToast('Payout configuration saved locally (Demo).')
    window.setTimeout(() => setSavedJustNow(false), 1800)
  }

  return (
    <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex items-center gap-2 pb-3">
        <Settings className="h-4 w-4 text-forge" />
        <h2 className="font-display text-sm font-bold text-ink">
          Payout Configuration
        </h2>
      </div>

      <div className="space-y-3 border-t border-slate-100 pt-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <label className="font-medium text-slate-600">Payout Threshold</label>
          <select
            value={localSettings.thresholdAda}
            onChange={(e) =>
              setLocalSettings((prev) => ({
                ...prev,
                thresholdAda: Number(e.target.value) as PayoutThresholdOption,
              }))
            }
            aria-label="Payout threshold"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 font-semibold text-ink outline-none cursor-pointer"
          >
            <option value={50}>50 ADA</option>
            <option value={100}>100 ADA</option>
            <option value={250}>250 ADA</option>
            <option value={500}>500 ADA</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-medium text-slate-600">Auto Payout</p>
            <p className="text-xs text-slate-400">
              Demo preference only
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={localSettings.autoPayoutEnabled}
            aria-label="Toggle auto payout"
            onClick={() =>
              setLocalSettings((prev) => ({
                ...prev,
                autoPayoutEnabled: !prev.autoPayoutEnabled,
              }))
            }
            className={cn(
              'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer',
              localSettings.autoPayoutEnabled ? 'bg-forge-bright' : 'bg-slate-200'
            )}
          >
            <span
              className={cn(
                'inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform',
                localSettings.autoPayoutEnabled
                  ? 'translate-x-4.5'
                  : 'translate-x-1'
              )}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <label className="font-medium text-slate-600">Frequency</label>
          <select
            value={localSettings.frequency}
            onChange={(e) =>
              setLocalSettings((prev) => ({
                ...prev,
                frequency: e.target.value as PayoutFrequencyOption,
              }))
            }
            aria-label="Payout frequency"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-ink outline-none cursor-pointer"
          >
            <option value="Daily">Daily</option>
            <option value="Weekly">Weekly</option>
            <option value="Monthly">Monthly</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-2">
          <label className="font-medium text-slate-600">Min. Payout (ADA)</label>
          <input
            type="number"
            min={1}
            max={500}
            value={localSettings.minPayoutAda}
            onChange={(e) =>
              setLocalSettings((prev) => ({
                ...prev,
                minPayoutAda: Math.max(1, Number(e.target.value) || 50),
              }))
            }
            aria-label="Minimum payout amount"
            className="h-8 w-24 rounded-lg border border-slate-200 px-2.5 text-right font-semibold text-ink outline-none focus:border-forge"
          />
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleSave}
          className="mt-1 w-full text-xs"
        >
          {savedJustNow ? (
            <>
              <Check className="h-3.5 w-3.5 text-forge-bright" />
              <span className="text-forge-bright">Settings Saved</span>
            </>
          ) : (
            'Save Settings'
          )}
        </Button>
      </div>
    </div>
  )
}
