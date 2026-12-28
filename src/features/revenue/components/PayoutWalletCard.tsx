import { FileText, Send, Wallet, Zap } from 'lucide-react'
import { CardanoMark } from '@/components/BrandLogo'
import { Button } from '@/components/ui/button'

interface PayoutWalletCardProps {
  walletConnected: boolean
  onToggleWallet: () => void
  availableBalanceAda: number
  onOpenPayoutModal: () => void
  onOpenTransactions: () => void
}

export function PayoutWalletCard({
  walletConnected,
  onToggleWallet,
  availableBalanceAda,
  onOpenPayoutModal,
  onOpenTransactions,
}: PayoutWalletCardProps) {
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-ink">
            Payout &amp; Wallet
          </h2>
          <div className="flex items-center gap-1">
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-forge">
              Cardano
            </span>
            <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-semibold text-forge-bright">
              C402
            </span>
          </div>
        </div>

        {walletConnected ? (
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-forge">
                  <Wallet className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink">
                    Demo Wallet
                  </p>
                  <p className="truncate font-mono text-xs text-slate-500">
                    addr1q9...8k2f (Placeholder)
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleWallet}
                title="Click to simulate disconnecting wallet"
                className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-forge-bright hover:bg-emerald-100 cursor-pointer"
              >
                Connected (Demo)
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                <CardanoMark className="h-4 w-4 text-forge" />
                Available Balance
              </span>
              <span className="font-display text-base font-bold text-ink">
                {availableBalanceAda.toFixed(2)} ADA
              </span>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center">
            <Wallet className="mx-auto h-7 w-7 text-slate-400" />
            <p className="mt-2 text-xs font-semibold text-ink">
              Wallet Disconnected (Demo)
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Simulate connecting a Cardano wallet to preview payouts.
            </p>
            <Button
              size="sm"
              onClick={onToggleWallet}
              className="mt-3 w-full text-xs"
            >
              <Zap className="h-3.5 w-3.5" />
              Connect Wallet (Demo)
            </Button>
          </div>
        )}
      </div>

      <div className="mt-4 space-y-2">
        <Button
          type="button"
          disabled={!walletConnected}
          onClick={onOpenPayoutModal}
          className="w-full bg-gradient-to-r from-forge to-forge-deep text-xs font-semibold"
        >
          <Send className="h-3.5 w-3.5" />
          Request Payout
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={onOpenTransactions}
          className="w-full text-xs"
        >
          <FileText className="h-3.5 w-3.5" />
          View Transactions
        </Button>
      </div>
    </div>
  )
}
