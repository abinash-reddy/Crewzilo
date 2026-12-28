import { useState } from 'react'
import { CheckCircle2, Send, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { calculatePayoutSummary } from '@/features/revenue/utils/revenueCalculations'

interface PayoutModalProps {
  open: boolean
  availableBalanceAda: number
  onClose: () => void
  onConfirmDemoPayout: (amountAda: number) => void
}

export function PayoutModal({
  open,
  availableBalanceAda,
  onClose,
  onConfirmDemoPayout,
}: PayoutModalProps) {
  const [amountInput, setAmountInput] = useState(
    String(Math.min(100, availableBalanceAda))
  )
  const [confirmed, setConfirmed] = useState(false)

  if (!open) return null

  const numericAmount = Math.min(
    availableBalanceAda,
    Math.max(0, Number(amountInput) || 0)
  )
  const summary = calculatePayoutSummary(numericAmount)

  const handleConfirm = () => {
    if (summary.requestedAda <= 0) return
    onConfirmDemoPayout(summary.requestedAda)
    setConfirmed(true)
  }

  const handleClose = () => {
    setConfirmed(false)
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
            Request Payout (Demo Preview)
          </h3>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close payout modal"
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {confirmed ? (
          <div className="mt-5 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-forge-bright">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h4 className="mt-3 font-display text-base font-bold text-ink">
              Demo Payout Request Simulated
            </h4>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Simulated request for{' '}
              <strong>{summary.requestedAda.toFixed(2)} ADA</strong> recorded in
              local preview state. No real Cardano transaction or wallet
              signature was executed.
            </p>
            <Button size="sm" onClick={handleClose} className="mt-5 w-full">
              Done
            </Button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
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
                max={availableBalanceAda}
                step={1}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold text-ink outline-none focus:border-forge"
              />
            </div>

            <dl className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Requested Amount</dt>
                <dd className="font-semibold text-ink">
                  {summary.requestedAda.toFixed(2)} ADA
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">
                  Simulated Network Fee (Demo)
                </dt>
                <dd className="font-medium text-slate-700">
                  {summary.networkFeeAda.toFixed(2)} ADA
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-200/70 pt-2">
                <dt className="font-semibold text-ink">
                  Est. Net Payout (Demo)
                </dt>
                <dd className="font-bold text-forge">
                  {summary.netEstimatedAda.toFixed(2)} ADA
                </dd>
              </div>
            </dl>

            <p className="text-xs leading-relaxed text-slate-400">
              Frontend demonstration only. No real Cardano wallet is connected.
            </p>

            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={summary.requestedAda <= 0}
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
