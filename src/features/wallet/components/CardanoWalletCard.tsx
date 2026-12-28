import { useState } from 'react'
import { Check, Copy, LogOut, Wallet, Zap } from 'lucide-react'
import { CardanoMark } from '@/components/BrandLogo'
import { Button } from '@/components/ui/button'
import {
  DEMO_WALLET_ADDRESS,
  DEMO_WALLET_TRUNCATED,
} from '@/features/wallet/data/mockWalletData'
import { useWalletStore } from '@/features/wallet/store/useWalletStore'

export function CardanoWalletCard({
  availableBalanceAda,
}: {
  availableBalanceAda: number
}) {
  const walletConnected = useWalletStore((s) => s.walletConnected)
  const connectWalletDemo = useWalletStore((s) => s.connectWalletDemo)
  const disconnectWalletDemo = useWalletStore((s) => s.disconnectWalletDemo)
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(DEMO_WALLET_ADDRESS)
    } catch {
      // ignore
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  if (!walletConnected) {
    return (
      <div className="flex h-full flex-col justify-between rounded-2xl border border-dashed border-emerald-200 bg-gradient-to-br from-mint to-white p-5 shadow-card">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink">
              <CardanoMark className="h-4 w-4 text-forge" />
              Cardano Wallet
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-500">
              Disconnected
            </span>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-600">
            Wallet connection is not yet implemented for mainnet. You can
            preview the connected state using a simulated placeholder wallet.
          </p>
        </div>

        <Button
          onClick={connectWalletDemo}
          className="mt-4 w-full bg-gradient-to-r from-forge to-forge-deep text-xs font-semibold"
        >
          <Zap className="h-3.5 w-3.5" />
          Connect Wallet (Demo)
        </Button>
      </div>
    )
  }

  return (
    <div
      className="relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-5 text-white shadow-[0_18px_40px_-14px_rgba(48,67,230,0.55)]"
      style={{
        background:
          'linear-gradient(135deg, var(--primary) 0%, var(--primary-hover) 55%, var(--primary-hover) 100%)',
      }}
    >
      {/* Decorative Cardano watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-6 -right-6 opacity-20"
      >
        <CardanoMark className="h-32 w-32 text-white" />
      </div>

      <div className="relative flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-display text-xs font-semibold text-white/95">
          <CardanoMark className="h-4 w-4 text-white" />
          Cardano Wallet
        </span>

        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-xs font-semibold text-white/85">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
            Connected (Demo)
          </span>
          <button
            type="button"
            onClick={disconnectWalletDemo}
            aria-label="Disconnect demo wallet"
            title="Disconnect Demo"
            className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20 hover:text-white cursor-pointer"
          >
            <LogOut className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div className="relative my-3">
        <p className="font-display text-3xl font-bold tracking-tight">
          {availableBalanceAda.toFixed(2)} ADA
        </p>
        <p className="mt-0.5 text-xs text-white/75">
          Cardano Preprod testnet · test money only
        </p>
      </div>

      <div className="relative flex items-center justify-between gap-2 rounded-xl border border-white/20 bg-white/12 px-3 py-2 backdrop-blur-xs">
        <div className="flex min-w-0 items-center gap-2">
          <Wallet className="h-3.5 w-3.5 shrink-0 text-white/80" />
          <span className="truncate font-mono text-xs text-white/95">
            {DEMO_WALLET_TRUNCATED}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy placeholder wallet address"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/15 px-2 py-1 text-xs font-semibold text-white hover:bg-white/25 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-300" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
    </div>
  )
}
