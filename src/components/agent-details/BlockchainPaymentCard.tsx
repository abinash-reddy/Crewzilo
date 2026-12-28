import { Zap } from 'lucide-react'
import { CardanoMark } from '@/components/BrandLogo'

export function BlockchainPaymentCard() {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-sm font-semibold text-ink">
          Blockchain &amp; Payment
        </h3>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
          Planned UI
        </span>
      </div>

      <div className="mt-3.5 grid grid-cols-2 gap-2.5">
        <div className="flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50/60 px-3 py-2">
          <CardanoMark className="h-4 w-4 shrink-0 text-forge" />
          <span className="text-xs font-medium text-ink">
            Cardano Powered
          </span>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-teal-100 bg-teal-50/60 px-3 py-2">
          <Zap className="h-4 w-4 shrink-0 text-forge-bright" />
          <span className="text-xs font-medium text-ink">
            C402
          </span>
        </div>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
        Designed for C402 usage-based micropayments on Cardano. Blockchain
        settlement is planned integration and not active yet.
      </p>
    </div>
  )
}
