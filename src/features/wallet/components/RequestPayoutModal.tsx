import { useState } from 'react'
import { CheckCircle2, Send, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DEMO_WALLET_TRUNCATED } from '@/features/wallet/data/mockWalletData'
import { useWalletStore } from '@/features/wallet/store/useWalletStore'

interface RequestPayoutModalProps {
  open: boolean
  availableBalanceAda: number
  onClose: () => void
  onSuccessToast: (msg: string) => void
}

export function RequestPayoutModal({
  open,
  availableBalanceAda,
  onClose,
  onSuccessToast,
}: RequestPayoutModalProps) {
  const payoutSettings = useWalletStore((s) => s.payoutSettings)
  const createDemoPayout = useWalletStore((s) => s.createDemoPayout)

  const [amountStr, setAmountStr] = useState(
    String(Math.min(100, availableBalanceAda))
  )
  const [error, setError] = useState<string | null>(null)
  const [confirmedAmount, setConfirmedAmount] = useState<number | null>(null)

  if (!open) return null

  const minThreshold = Math.max(1, payoutSettings.minPayoutAda)
  const numericAmount = Number(amountStr)
  const demoNetworkFee = 0.17

  const handleConfirm = () => {
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Amount must be greater than 0 ADA.')
      return
    }
    if (numericAmount < minThreshold) {
      setError(`Minimum payout threshold is ${minThreshold} ADA.`)
      return
    }
    if (numericAmount > availableBalanceAda) {
      setError(
        `Amount cannot exceed your available balance (${availableBalanceAda.toFixed(2)} ADA).`
      )
      return
    }
    setError(null)
    createDemoPayout(numericAmount, DEMO_WALLET_TRUNCATED)
    setConfirmedAmount(numericAmount)
    onSuccessToast(
      `Demo payout request for ${numericAmount.toFixed(2)} ADA created.`
    )
  }

  const handleClose = () => {
    setError(null)
    setConfirmedAmount(null)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Request Payout (Demo)"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-display text-base font-bold text-ink">
            Request Payout (Demo)
          </h3>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close request payout modal"
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {confirmedAmount !== null ? (
          <div className="mt-5 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-forge-bright">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <span className="mt-3 inline-block rounded-full bg-emerald-50 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-forge">
              DEMO STATUS
            </span>
            <h4 className="mt-2 font-display text-base font-bold text-ink">
              Demo Payout Request Created
            </h4>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Simulated payout of <strong>{confirmedAmount.toFixed(2)} ADA</strong>{' '}
              has been added to your local transaction history. No real Cardano
              payout occurred.
            </p>
            <Button size="sm" onClick={handleClose} className="mt-5 w-full">
              Done
            </Button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between text-xs">
                <label className="font-semibold text-ink">
                  Amount (ADA)
                </label>
                <span className="text-slate-500">
                  Available: {availableBalanceAda.toFixed(2)} ADA
                </span>
              </div>
              <input
                type="number"
                min={1}
                step={1}
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                aria-label="Payout amount in ADA"
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold text-ink outline-none focus:border-forge"
              />
              <p className="mt-1 text-xs text-slate-400">
                Minimum threshold: {minThreshold} ADA
              </p>
            </div>

            <dl className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Destination (Placeholder)</dt>
                <dd className="font-mono font-medium text-ink">
                  {DEMO_WALLET_TRUNCATED}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Est. Network Fee (Demo)</dt>
                <dd className="font-medium text-slate-700">
                  {demoNetworkFee.toFixed(2)} ADA
                </dd>
              </div>
            </dl>

            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirm}
                className="bg-gradient-to-r from-forge to-forge-deep"
              >
                <Send className="h-3.5 w-3.5" />
                Confirm Demo Payout
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
