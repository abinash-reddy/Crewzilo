import { useState } from 'react'
import { KeyRound, QrCode, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FAKE_2FA_BACKUP_CODES } from '@/features/settings/data/mockSettingsData'

interface TwoFactorCardProps {
  enabled: boolean
  onToggle: () => void
  onFeedback: (msg: string) => void
}

export function TwoFactorCard({
  enabled,
  onToggle,
  onFeedback,
}: TwoFactorCardProps) {
  const [confirmOpen, setConfirmOpen] = useState(false)

  return (
    <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-mint text-forge">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-base font-bold text-ink">
              Two-Factor Authentication (Demo)
            </h3>
            <p className="text-xs text-slate-500">
              Non-functional UI preview of authenticator app setup & sample backup codes.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant={enabled ? 'outline' : 'default'}
          onClick={() => setConfirmOpen(true)}
          className={
            enabled
              ? 'h-9 rounded-xl border-line text-xs'
              : 'h-9 rounded-xl bg-forge text-xs text-on-primary hover:bg-forge-deep'
          }
        >
          {enabled ? 'Disable Demo 2FA' : 'Enable Demo 2FA'}
        </Button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Authenticator preview */}
        <div className="rounded-xl border border-line bg-bg p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink">
            <QrCode className="h-4 w-4 text-forge" />
            Authenticator App Preview (Not Active)
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-dashed border-forge/40 bg-white text-xs font-semibold text-forge">
              DEMO QR
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Status:{' '}
              <span className="font-semibold text-ink">
                {enabled ? 'Enabled (Demo)' : 'Disabled (Demo)'}
              </span>
              . No real TOTP secret is generated or bound to this account.
            </p>
          </div>
        </div>

        {/* Fake sample backup codes */}
        <div className="rounded-xl border border-line bg-bg p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink">
            <KeyRound className="h-4 w-4 text-forge-bright" />
            Sample Backup Codes (Clearly Fake)
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {FAKE_2FA_BACKUP_CODES.map((code) => (
              <code
                key={code}
                className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-center font-mono text-xs text-slate-700"
              >
                {code}
              </code>
            ))}
          </div>
        </div>
      </div>

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-xl">
            <h4 className="font-display text-base font-bold text-ink">
              {enabled ? 'Disable Demo 2FA?' : 'Enable Demo 2FA?'}
            </h4>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              This updates only the local frontend demonstration state. Real two-factor
              enforcement will be handled during backend integration.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmOpen(false)}
                className="h-9 rounded-xl border-line text-xs"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => {
                  onToggle()
                  onFeedback(
                    `Demo 2FA ${enabled ? 'disabled' : 'enabled'} locally.`
                  )
                  setConfirmOpen(false)
                }}
                className="h-9 rounded-xl bg-forge text-xs text-on-primary hover:bg-forge-deep"
              >
                Confirm
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
