import {
  BadgeCheck,
  BarChart3,
  Bot,
  Code2,
  Database,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react'
import { useAgentBuilderStore } from '@/features/agent-builder/store/useAgentBuilderStore'
import type { AgentIconKey } from '@/features/agent-builder/types/builderTypes'

export function BuilderAgentIcon({
  iconKey,
  className = 'h-5 w-5',
}: {
  iconKey: AgentIconKey
  className?: string
}) {
  switch (iconKey) {
    case 'code':
      return <Code2 className={className} />
    case 'bot':
      return <Bot className={className} />
    case 'search':
      return <Search className={className} />
    case 'bar-chart':
      return <BarChart3 className={className} />
    case 'sparkles':
      return <Sparkles className={className} />
    case 'database':
      return <Database className={className} />
  }
}

export function AgentProfilePreview() {
  const draft = useAgentBuilderStore((s) => s.draft)

  const pricingLabel =
    draft.pricingTier === 'free'
      ? 'Free'
      : draft.pricingTier === 'c402'
        ? `Pay per use (${draft.priceAda || '2'} ADA)`
        : `Custom (${draft.priceAda || '5'} ADA)`

  return (
    <div className="rounded-2xl border border-slate-200/85 bg-slate-50/70 p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
        Live Marketplace Card Preview
      </p>

      <div className="mt-2.5 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-forge to-forge-deep text-on-primary shadow-xs">
            <BuilderAgentIcon iconKey={draft.iconKey} className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <p className="truncate font-display text-sm font-semibold text-ink">
                {draft.name || 'Untitled Agent'}
              </p>
              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-forge-bright" />
            </div>
            <span className="mt-0.5 inline-block rounded bg-emerald-50 px-2 py-0.5 text-xs font-medium text-forge">
              {draft.category}
            </span>
          </div>
        </div>

        <p className="mt-2.5 line-clamp-2 text-xs text-slate-600">
          {draft.shortDescription || 'Add a short description for your agent.'}
        </p>

        <div className="mt-2.5 flex flex-wrap gap-1">
          {draft.tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-600"
            >
              {tag}
            </span>
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-forge">
            <Zap className="h-3 w-3" />
            {pricingLabel}
          </span>
          <span className="text-xs font-medium text-slate-400">
            Demo Preview
          </span>
        </div>
      </div>
    </div>
  )
}
