import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { BadgeCheck, Heart, Play } from 'lucide-react'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import { portraitOf } from '@/components/illustrations/agentPortraits'
import { motion, useReducedMotion } from 'motion/react'
import { PricingBadge } from '@/components/marketplace/PricingBadge'
import { RatingDisplay } from '@/components/marketplace/RatingDisplay'
import type { MarketplaceCardAgent } from '@/features/agents/adapters/marketplaceAdapters'
import { cn } from '@/lib/utils'

interface AgentItemProps {
  agent: MarketplaceCardAgent
  isFavorite: boolean
  onToggleFavorite: (id: string) => void
  index: number
}

/** A coloured poster: the agent, its name set large, what it does and one button to run it. */
export function AgentCard({
  agent,
  isFavorite,
  onToggleFavorite,
  index,
}: Omit<AgentItemProps, 'onToggleFavorite'> & { onToggleFavorite?: (id: string) => void }) {
  const prefersReduced = useReducedMotion()
  const art = portraitOf(agent)

  return (
    <motion.article
      // Cards only change places where they can be filtered and saved.
      layout={!prefersReduced && Boolean(onToggleFavorite)}
      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: prefersReduced ? 0 : Math.min(index, 8) * 0.05, ease: [0.22, 1, 0.36, 1] }}
      style={{ '--tone': art.color, '--tone-ink': art.ink } as CSSProperties}
      className="agent-poster group relative isolate flex h-full flex-col overflow-hidden rounded-[28px]"
    >
      <div className="relative h-52 shrink-0 overflow-hidden">
        <span aria-hidden className="agent-poster-disc" />
        <AgentPortrait
          agent={agent}
          bare
          className="absolute inset-x-0 bottom-[-14%] mx-auto h-[112%] w-60 transition-transform duration-500 ease-out group-hover:-translate-y-3 group-hover:scale-105 motion-reduce:transform-none"
        />
        <PricingBadge pricingModel={agent.pricingModel} price={agent.priceLabel} className="absolute left-4 top-4 border-transparent bg-white py-1.5 text-xs shadow-card" />
        {onToggleFavorite && (
          <button
            type="button"
            onClick={() => onToggleFavorite(agent.id)}
            aria-label={isFavorite ? `Remove ${agent.name} from favourites` : `Save ${agent.name} to favourites`}
            aria-pressed={isFavorite}
            className="absolute right-3 top-3 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white text-slate-500 shadow-card transition-colors hover:text-rose-500"
          >
            <Heart className={cn('h-4 w-4 transition-transform active:scale-125', isFavorite && 'fill-rose-500 text-rose-500')} />
          </button>
        )}
      </div>

      <div className="relative m-2 mt-0 flex flex-1 flex-col rounded-[22px] bg-white p-5">
        <div className="flex items-center gap-1.5">
          <h3 className="min-w-0 truncate font-display text-xl font-extrabold tracking-[-0.03em] text-ink">
            <Link to={`/agents/${agent.id}`} className="after:absolute after:inset-0 after:content-['']">{agent.name}</Link>
          </h3>
          {agent.verified && (
            <BadgeCheck className="h-5 w-5 shrink-0 text-[color:var(--tone-ink)]" aria-label={agent.isDemoData ? 'Verified Demo Agent' : 'Verified agent'} />
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-sm font-semibold text-[color:var(--tone-ink)]">{agent.category}</span>
          <RatingDisplay rating={agent.rating} reviewCountLabel={agent.reviewCountLabel} isDemo={agent.isDemoData} />
        </div>
        <p className="mt-3 flex-1 text-[0.95rem] leading-relaxed text-slate-600">{agent.description}</p>
        <Link
          to={`/agents/${agent.id}`}
          aria-label={`Run ${agent.name}`}
          className="agent-poster-run relative z-10 mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-full text-sm font-bold"
        >
          <Play className="h-3.5 w-3.5 fill-current" aria-hidden /> Run {agent.name}
        </Link>
      </div>
    </motion.article>
  )
}

export function AgentListItem({
  agent,
  isFavorite,
  onToggleFavorite,
  index,
}: AgentItemProps) {
  const prefersReduced = useReducedMotion()
  const art = portraitOf(agent)

  return (
    <motion.article
      layout={!prefersReduced}
      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay: prefersReduced ? 0 : index * 0.03,
      }}
      style={{ '--tone': art.color, '--tone-ink': art.ink } as CSSProperties}
      className="agent-poster group flex flex-col justify-between gap-4 rounded-[24px] p-2 pr-5 sm:flex-row sm:items-center"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:items-center">
        <AgentPortrait agent={agent} bare className="h-28 w-28 shrink-0" />
        <div className="w-full min-w-0 flex-1 rounded-[18px] bg-white p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/agents/${agent.id}`}
              className="font-display text-lg font-extrabold tracking-[-0.03em] text-ink"
            >
              {agent.name}
            </Link>
            {agent.verified && (
              <BadgeCheck className="h-4 w-4 text-[color:var(--tone-ink)]" />
            )}
            <span className="text-sm font-semibold text-[color:var(--tone-ink)]">
              {agent.category}
            </span>
            <RatingDisplay
              rating={agent.rating}
              reviewCountLabel={agent.reviewCountLabel}
              isDemo={agent.isDemoData}
            />
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
            {agent.description}
          </p>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {agent.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 pb-2 pl-3 sm:flex-col sm:items-end sm:pb-0 sm:pl-0">
        <div className="flex items-center gap-2">
          <PricingBadge pricingModel={agent.pricingModel} price={agent.priceLabel} className="border-transparent bg-white py-1.5" />
          <button
            type="button"
            onClick={() => onToggleFavorite(agent.id)}
            aria-label={
              isFavorite
                ? `Remove ${agent.name} from favourites`
                : `Save ${agent.name} to favourites`
            }
            aria-pressed={isFavorite}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-slate-500 transition-colors hover:text-rose-500 cursor-pointer"
          >
            <Heart
              className={cn(
                'h-4 w-4',
                isFavorite ? 'fill-rose-500 text-rose-500' : ''
              )}
            />
          </button>
        </div>

        <Link
          to={`/agents/${agent.id}`}
          className="agent-poster-run inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-bold"
        >
          <Play className="h-3.5 w-3.5 fill-current" aria-hidden /> Run {agent.name}
        </Link>
      </div>
    </motion.article>
  )
}
