import { ArrowLeftRight, QrCode, Send, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface PayoutActionsProps {
  walletConnected: boolean
  onOpenRequestPayout: () => void
  onOpenTransfer: () => void
  onOpenReceive: () => void
}

export function PayoutActions({
  walletConnected,
  onOpenRequestPayout,
  onOpenTransfer,
  onOpenReceive,
}: PayoutActionsProps) {
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex items-center gap-2 pb-3">
        <Zap className="h-4 w-4 text-forge" />
        <h2 className="font-display text-sm font-bold text-ink">
          Payout Actions
        </h2>
      </div>

      <div className="space-y-2.5">
        <Button
          type="button"
          disabled={!walletConnected}
          onClick={onOpenRequestPayout}
          className="w-full bg-gradient-to-r from-forge to-forge-deep text-xs font-semibold"
        >
          <Send className="h-3.5 w-3.5" />
          Request Payout
        </Button>

        <Button
          type="button"
          variant="outline"
          disabled={!walletConnected}
          onClick={onOpenTransfer}
          className="w-full text-xs"
        >
          <ArrowLeftRight className="h-3.5 w-3.5 text-forge" />
          Transfer ADA
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={onOpenReceive}
          className="w-full text-xs"
        >
          <QrCode className="h-3.5 w-3.5 text-forge" />
          Receive ADA
        </Button>
      </div>

      {!walletConnected && (
        <p className="mt-2 text-center text-xs text-slate-400">
          Connect demo wallet to enable payouts &amp; transfers.
        </p>
      )}
    </div>
  )
}
