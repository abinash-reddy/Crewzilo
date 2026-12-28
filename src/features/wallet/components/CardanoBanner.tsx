import { Link } from 'react-router-dom'
import { ArrowUpRight, Coins, Info, Layers, Percent, Zap } from 'lucide-react'
import { CardanoMark } from '@/components/BrandLogo'
import { Button } from '@/components/ui/button'

export function QuickInfoCard() {
  return (
    <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex items-center justify-between gap-2 pb-3">
        <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink">
          <Info className="h-4 w-4 text-forge" />
          Quick Info
        </span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
          Planned / Demo
        </span>
      </div>

      <dl className="space-y-2.5 border-t border-slate-100 pt-3 text-xs">
        <div className="flex items-center justify-between">
          <dt className="inline-flex items-center gap-1.5 text-slate-500">
            <CardanoMark className="h-3.5 w-3.5 text-forge" />
            Network
          </dt>
          <dd className="font-semibold text-ink">
            Cardano Preprod testnet · test money only
          </dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="inline-flex items-center gap-1.5 text-slate-500">
            <Coins className="h-3.5 w-3.5 text-forge" />
            Token
          </dt>
          <dd className="font-semibold text-ink">ADA</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="inline-flex items-center gap-1.5 text-slate-500">
            <Zap className="h-3.5 w-3.5 text-forge" />
            Payment Model
          </dt>
          <dd className="font-semibold text-ink">C402 Pay Per Use</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="inline-flex items-center gap-1.5 text-slate-500">
            <Percent className="h-3.5 w-3.5 text-slate-400" />
            Platform Fee
          </dt>
          <dd className="font-semibold text-ink">10% (illustrative)</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="inline-flex items-center gap-1.5 text-slate-500">
            <Layers className="h-3.5 w-3.5 text-forge-bright" />
            Settlement
          </dt>
          <dd className="font-semibold text-forge-bright">On-chain planned</dd>
        </div>
      </dl>

      <p className="mt-3 border-t border-slate-100 pt-2.5 text-xs leading-relaxed text-slate-500">
        Developers earn per agent execution via C402 micropayments, routed to
        their Cardano wallet once live settlement launches.
      </p>
    </div>
  )
}

export function CardanoBanner() {
  return (
    <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-mint via-white to-mint p-5 shadow-card">
      <div className="flex items-center gap-2.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-white shadow-2xs">
          <CardanoMark className="h-5 w-5 text-forge" />
        </span>
        <div>
          <h3 className="font-display text-sm font-bold text-ink">
            Get Paid in ADA
          </h3>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-forge">
            C402 · Planned Architecture
          </span>
        </div>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
        Receive your agent revenue through usage-based payments and Cardano
        settlement.
      </p>

      <Link to="/docs" className="mt-3.5 block">
        <Button variant="outline" size="sm" className="w-full text-xs">
          Learn More
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Button>
      </Link>
    </div>
  )
}
