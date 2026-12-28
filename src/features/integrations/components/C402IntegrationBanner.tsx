import { brand } from '@/config/brand'
import { Link } from 'react-router-dom'
import { ArrowRight, Zap } from 'lucide-react'
import { CardanoMark } from '@/components/BrandLogo'
import { Button } from '@/components/ui/button'

export function C402IntegrationBanner() {
  return (
    <div className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-100 bg-gradient-to-br from-mint via-white to-mint p-5 shadow-card sm:flex-row sm:items-center">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-200 bg-white shadow-2xs">
          <CardanoMark className="h-6 w-6 text-forge" />
        </span>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-bold text-ink">
              Build, Integrate &amp; Monetize with C402
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-forge">
              <Zap className="h-3 w-3" />
              C402 Planned
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Use {brand.name} APIs to integrate AI agents, track usage and handle
            payments with C402 on Cardano (payment infrastructure planned).
          </p>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap gap-2">
        <Link to="/dev/agents/new">
          <Button size="sm" className="bg-gradient-to-r from-forge to-forge-deep text-xs">
            Get Started
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
        <Link to="/docs">
          <Button variant="outline" size="sm" className="text-xs">
            Learn More
          </Button>
        </Link>
      </div>
    </div>
  )
}
