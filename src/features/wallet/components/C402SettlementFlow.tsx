import { CheckCircle2, Code2, Layers, Wallet } from 'lucide-react'
import { CardanoMark } from '@/components/BrandLogo'
import { C402_SETTLEMENT_STEPS } from '@/features/wallet/data/mockWalletData'

export function C402SettlementFlow() {
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <h2 className="font-display text-base font-bold text-ink">
            C402 Settlement
          </h2>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-forge">
            Demonstration
          </span>
        </div>

        <div className="relative space-y-3 border-t border-slate-100 pt-3">
          {C402_SETTLEMENT_STEPS.map((item, idx) => (
            <div key={item.step} className="relative flex items-start gap-3">
              {/* Vertical connector line */}
              {idx < C402_SETTLEMENT_STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute left-4 top-8 h-5 w-px border-l border-dashed border-emerald-200"
                />
              )}

              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50/70">
                {idx === 0 ? (
                  <Code2 className="h-4 w-4 text-forge" />
                ) : idx === 1 ? (
                  <Layers className="h-4 w-4 text-forge" />
                ) : idx === 2 ? (
                  <CardanoMark className="h-4 w-4 text-forge" />
                ) : (
                  <Wallet className="h-4 w-4 text-forge-bright" />
                )}
              </span>

              <div className="min-w-0 flex-1">
                <p className="font-display text-xs font-bold text-ink">
                  {item.title}
                </p>
                <p className="text-xs leading-snug text-slate-500">
                  {item.description}
                </p>
              </div>

              <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-forge-bright" />
            </div>
          ))}
        </div>
      </div>

      <p className="mt-3 border-t border-slate-100 pt-2.5 text-xs leading-relaxed text-slate-400">
        C402 SETTLEMENT — DEMONSTRATION: Actual on-chain settlement will be
        integrated during backend development.
      </p>
    </div>
  )
}
