import { useState } from 'react'
import { Check, Copy, QrCode, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DEMO_WALLET_ADDRESS } from '@/features/wallet/data/mockWalletData'

interface ReceiveAdaModalProps {
  open: boolean
  onClose: () => void
}

export function ReceiveAdaModal({ open, onClose }: ReceiveAdaModalProps) {
  const [copied, setCopied] = useState(false)

  if (!open) return null

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(DEMO_WALLET_ADDRESS)
    } catch {
      // ignore
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Receive ADA (Demo)"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-display text-base font-bold text-ink">
            Receive ADA (Demo)
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receive modal"
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clearly labeled DEMO QR-style placeholder */}
        <div className="mx-auto mt-5 flex h-40 w-40 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/50">
          <QrCode className="h-20 w-20 text-forge" />
          <span className="mt-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-forge shadow-2xs">
            DEMO QR ONLY
          </span>
        </div>

        <p className="mt-4 text-xs font-semibold text-ink">
          Placeholder Wallet Address
        </p>
        <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
          <span className="truncate font-mono text-xs text-slate-700">
            {DEMO_WALLET_ADDRESS}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-forge cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-forge-bright" />
                <span className="text-forge-bright">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          This is a placeholder address on Cardano Preprod testnet · test money only. Do
          not send real ADA to this address.
        </p>

        <Button
          variant="outline"
          size="sm"
          onClick={onClose}
          className="mt-4 w-full"
        >
          Close
        </Button>
      </div>
    </div>
  )
}
