import { BadgeCheck, Calendar, Check, Download, Heart, Share2, Star, Users } from 'lucide-react'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import { type AgentDetailData } from '@/data/mockAgentDetails'
import { cn } from '@/lib/utils'

interface AgentHeaderProps {
  data: AgentDetailData
  isFavorite: boolean
  onToggleFavorite: () => void
  shareCopied: boolean
  onShare: () => void
}

export function AgentHeader({
  data,
  isFavorite,
  onToggleFavorite,
  shareCopied,
  onShare,
}: AgentHeaderProps) {
  const { agent } = data

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
        <AgentPortrait agent={agent} className="h-28 w-28 shrink-0 rounded-3xl shadow-lift sm:h-36 sm:w-36" />

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                {agent.name}
              </h1>
              {agent.verified && (
                <BadgeCheck
                  className="h-5 w-5 shrink-0 text-forge-bright"
                  aria-label="Verified Demo Agent"
                />
              )}
            </div>

            {/* Mobile favourite & share */}
            <div className="flex items-center gap-2 sm:hidden">
              <button
                type="button"
                onClick={onToggleFavorite}
                aria-label={isFavorite ? 'Remove from favourites' : 'Save to favourites'}
                aria-pressed={isFavorite}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600"
              >
                <Heart
                  className={cn(
                    'h-4 w-4',
                    isFavorite ? 'fill-rose-500 text-rose-500' : ''
                  )}
                />
              </button>
              <button
                type="button"
                onClick={onShare}
                aria-label="Share agent link"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600"
              >
                {shareCopied ? (
                  <Check className="h-4 w-4 text-forge-bright" />
                ) : (
                  <Share2 className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
            {agent.description}
          </p>

          {/* Category + Skill Tags */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-forge">
              {agent.category}
            </span>
            {data.skills.map((skill) => (
              <span
                key={skill}
                className="rounded-full border border-slate-200/85 bg-white px-3 py-1 text-xs font-medium text-slate-700"
              >
                {skill}
              </span>
            ))}
          </div>

          {/* Metrics Row (Demo Data) */}
          <div
            className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600"
            title="Illustrative demonstration metrics"
          >
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {agent.rating.toFixed(1)}
              <span className="font-normal text-slate-500">
                ({agent.reviewCountLabel}+ demo reviews)
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Download className="h-3.5 w-3.5 text-forge" />
              <strong className="font-semibold text-ink">
                {data.executionsLabel}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-forge" />
              <strong className="font-semibold text-ink">
                {data.usersLabel}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <Calendar className="h-3.5 w-3.5 text-forge" />
              {data.lastUpdated} (demo)
            </span>
          </div>
        </div>
      </div>

      {/* Desktop Favourite & Share Buttons */}
      <div className="hidden shrink-0 items-center gap-2 sm:flex">
        <button
          type="button"
          onClick={onToggleFavorite}
          aria-label={isFavorite ? 'Remove from favourites' : 'Save to favourites'}
          aria-pressed={isFavorite}
          className={cn(
            'flex h-10 w-10 items-center justify-center rounded-full border bg-white transition-colors cursor-pointer',
            isFavorite
              ? 'border-rose-200 bg-rose-50/70 text-rose-500'
              : 'border-slate-200 text-slate-500 hover:border-rose-200 hover:text-rose-500'
          )}
        >
          <Heart className={cn('h-4 w-4', isFavorite ? 'fill-rose-500' : '')} />
        </button>

        <button
          type="button"
          onClick={onShare}
          aria-label="Share agent link"
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-600 transition-colors hover:border-emerald-200 hover:text-forge cursor-pointer"
        >
          {shareCopied ? (
            <>
              <Check className="h-4 w-4 text-forge-bright" />
              <span className="text-forge-bright">Copied</span>
            </>
          ) : (
            <Share2 className="h-4 w-4" />
          )}
        </button>
      </div>
    </div>
  )
}
