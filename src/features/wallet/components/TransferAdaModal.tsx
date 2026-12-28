import { useState } from 'react'
import { ArrowLeftRight, CheckCircle2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useWalletStore } from '@/features/wallet/store/useWalletStore'

interface TransferAdaModalProps {
  open: boolean
  availableBalanceAda: number
  onClose: () => void
  onSuccessToast: (msg: string) => void
}

export function TransferAdaModal({
  open,
  availableBalanceAda,
  onClose,
  onSuccessToast,
}: TransferAdaModalProps) {
  const createDemoTransfer = useWalletStore((s) => s.createDemoTransfer)

  const [recipient, setRecipient] = useState('addr1q9demo_recipient_placeholder')
  const [amountStr, setAmountStr] = useState('25')
  const [step, setStep] = useState<'form' | 'review' | 'done'>('form')
  const [error, setError] = useState<string | null>(null)

  if (!open) return null

  const numericAmount = Number(amountStr)

  const handleReview = () => {
    if (!recipient.trim() || recipient.trim().length < 8) {
      setError('Enter a valid placeholder recipient address.')
      return
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Amount must be greater than 0 ADA.')
      return
    }
    if (numericAmount > availableBalanceAda) {
      setError('Amount exceeds available demo balance.')
      return
    }
    setError(null)
    setStep('review')
  }

  const handleConfirm = () => {
    createDemoTransfer(recipient.trim(), numericAmount)
    setStep('done')
    onSuccessToast(
      `Demo transfer of ${numericAmount.toFixed(2)} ADA recorded locally.`
    )
  }

  const handleClose = () => {
    setError(null)
    setStep('form')
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Transfer ADA (Demo)"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-display text-base font-bold text-ink">
            Transfer ADA (Demo Preview)
          </h3>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close transfer modal"
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {step === 'done' && (
          <div className="mt-5 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-forge-bright">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h4 className="mt-3 font-display text-base font-bold text-ink">
              Demo Transfer Simulated
            </h4>
            <p className="mt-1.5 text-xs text-slate-600">
              Recorded a local demo transfer of{' '}
              <strong>{numericAmount.toFixed(2)} ADA</strong>. No real ADA was
              moved.
            </p>
            <Button size="sm" onClick={handleClose} className="mt-5 w-full">
              Done
            </Button>
          </div>
        )}

        {step === 'review' && (
          <div className="mt-4 space-y-4">
            <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs">
              <p>
                <strong>Recipient (Demo):</strong>{' '}
                <span className="font-mono">{recipient}</span>
              </p>
              <p>
                <strong>Amount:</strong> {numericAmount.toFixed(2)} ADA
              </p>
              <p className="text-slate-500">
                Simulated fee: 0.17 ADA · Preview only
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStep('form')}
              >
                Back
              </Button>
              <Button size="sm" onClick={handleConfirm}>
                Confirm Demo Transfer
              </Button>
            </div>
          </div>
        )}

        {step === 'form' && (
          <div className="mt-4 space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-ink">
                Recipient Address (Placeholder)
              </label>
              <input
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-xs outline-none focus:border-forge"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">
                Amount (ADA)
              </label>
              <input
                type="number"
                min={1}
                step={1}
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-forge"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={handleClose}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleReview}>
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Review Transfer
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
