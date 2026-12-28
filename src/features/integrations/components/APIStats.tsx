import { Clock, Code2, Coins, Layers } from 'lucide-react'
import { useIntegrationsStore } from '@/features/integrations/store/useIntegrationsStore'

function Spark({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 64 24" fill="none" className="h-6 w-14 shrink-0" aria-hidden="true">
      <path
        d="M2 19C10 17 15 11 24 13C32 15 38 7 47 9C53 10 58 5 62 3"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function APIStats() {
  const apiKeys = useIntegrationsStore((s) => s.apiKeys)
  const activeCount = apiKeys.filter((k) => k.status === 'Active').length

  const cards = [
    {
      label: 'Total API Calls',
      value: '1.24M',
      delta: '+32% vs last 30 days (Demo)',
      icon: Code2,
      spark: 'var(--primary)',
    },
    {
      label: 'Active API Keys',
      value: String(activeCount),
      delta: '+1 new (Demo)',
      icon: Layers,
      spark: 'var(--primary-bright)',
    },
    {
      label: 'Avg. Response Time',
      value: '420 ms',
      delta: '18% faster (Demo)',
      icon: Clock,
      spark: 'var(--primary-bright)',
    },
    {
      label: 'C402 Usage (Cost)',
      value: '52.00 ADA',
      delta: '+21% vs last 30 days (Demo)',
      icon: Coins,
      spark: 'var(--primary)',
    },
  ]

  return (
    <section aria-label="API Overview Metrics (Demo)">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon
          return (
            <div
              key={c.label}
              className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-forge">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-500">
                      {c.label}
                    </p>
                    <p className="font-display text-lg font-bold text-ink">
                      {c.value}
                    </p>
                  </div>
                </div>
                <Spark color={c.spark} />
              </div>
              <p className="mt-2.5 text-xs font-medium text-forge-bright">
                ↑ {c.delta}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
