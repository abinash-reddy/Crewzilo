import { Star } from 'lucide-react'

interface RatingDisplayProps {
  /** null = no reviews yet. */
  rating: number | null
  reviewCountLabel: string
  /** Demo listings carry illustrative figures; live ones carry real reviews. */
  isDemo?: boolean
}

export function RatingDisplay({ rating, reviewCountLabel, isDemo = true }: RatingDisplayProps) {
  if (rating === null) {
    return (
      <span
        className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-normal text-slate-400"
        title="This agent has not been reviewed yet"
      >
        <Star className="h-3.5 w-3.5 text-slate-300" />
        <span>{reviewCountLabel}</span>
      </span>
    )
  }

  return (
    <span
      className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-ink"
      title={isDemo ? 'Illustrative demo rating and review count' : 'Average of real user reviews'}
    >
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
      <span>{rating.toFixed(1)}</span>
      <span className="font-normal text-slate-400">({reviewCountLabel})</span>
    </span>
  )
}
