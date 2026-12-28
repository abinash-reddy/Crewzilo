import { BarChart3, Layers, ShieldCheck, Zap } from 'lucide-react'
import { CardanoMark } from '@/components/BrandLogo'

const BANNER_FEATURES = [
  {
    title: 'Secure & Transparent',
    subtitle: 'Verifiable settlement (Planned)',
    icon: ShieldCheck,
  },
  {
    title: 'Usage-Based Earnings',
    subtitle: 'Pay per execution (C402 spec)',
    icon: Layers,
  },
  {
    title: 'Real-Time Tracking',
    subtitle: 'Monitor revenue (Demo preview)',
    icon: BarChart3,
  },
  {
    title: 'Instant Payouts',
    subtitle: 'Designed for Cardano wallets',
    icon: Zap,
  },
]

export function CardanoBanner() {
  return (
    <section
      aria-label="Cardano and C402 Architecture"
      className="rounded-2xl border border-emerald-100 bg-gradient-to-r from-mint via-white to-mint p-5 shadow-card"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-white shadow-2xs">
            <CardanoMark className="h-5 w-5 text-forge" />
          </span>
          <div>
            <h2 className="font-display text-sm font-bold text-ink">
              Powered by Cardano + C402
            </h2>
            <p className="text-xs text-slate-500">
              Planned settlement &amp; micropayment capabilities (not live on
              mainnet yet).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {BANNER_FEATURES.map((feat) => {
            const Icon = feat.icon
            return (
              <div
                key={feat.title}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2"
              >
                <Icon className="h-4 w-4 shrink-0 text-forge" />
                <div className="min-w-0">
                  <p className="truncate font-display text-xs font-semibold text-ink">
                    {feat.title}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {feat.subtitle}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
