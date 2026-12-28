import { Code2, Layers, ShieldCheck, Zap } from 'lucide-react'
import { type AgentDetailData } from '@/data/mockAgentDetails'
import { cn } from '@/lib/utils'

function HighlightIcon({
  name,
  theme,
}: {
  name: 'zap' | 'code' | 'shield' | 'layers'
  theme: 'violet' | 'teal' | 'indigo' | 'emerald'
}) {
  const color =
    theme === 'teal' || theme === 'emerald'
      ? 'text-forge-bright'
      : 'text-forge'
  switch (name) {
    case 'zap':
      return <Zap className={cn('h-5 w-5', color)} />
    case 'code':
      return <Code2 className={cn('h-5 w-5', color)} />
    case 'shield':
      return <ShieldCheck className={cn('h-5 w-5', color)} />
    case 'layers':
      return <Layers className={cn('h-5 w-5', color)} />
  }
}

export function AgentOverview({ data }: { data: AgentDetailData }) {
  return (
    <section className="space-y-4">
      <h2 className="font-display text-xl font-bold text-ink">
        About This Agent
      </h2>
      <p className="text-sm leading-relaxed text-slate-600 sm:text-[15px]">
        {data.aboutDescription}
      </p>

      <div className="grid grid-cols-1 gap-3.5 pt-2 sm:grid-cols-2 lg:grid-cols-4">
        {data.highlights.map((item) => {
          const isTeal = item.theme === 'teal' || item.theme === 'emerald'
          return (
            <div
              key={item.title}
              className={cn(
                'rounded-2xl border p-4 shadow-2xs',
                isTeal
                  ? 'border-teal-100/90 bg-gradient-to-br from-teal-50/60 via-white to-white'
                  : 'border-emerald-100/90 bg-gradient-to-br from-emerald-50/60 via-white to-white'
              )}
            >
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 shrink-0">
                  <HighlightIcon name={item.iconName} theme={item.theme} />
                </span>
                <div>
                  <h3 className="font-display text-sm font-semibold text-ink">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {item.subtitle}
                  </p>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
