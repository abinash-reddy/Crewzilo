import { useState } from 'react'
import { Star, ThumbsUp } from 'lucide-react'
import { type AgentDetailData } from '@/data/mockAgentDetails'
import { cn } from '@/lib/utils'

export function AgentReviews({ data }: { data: AgentDetailData }) {
  const [helpfulIds, setHelpfulIds] = useState<string[]>([])

  const toggleHelpful = (id: string) => {
    setHelpfulIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-bold text-ink">
          Reviews &amp; Ratings
        </h2>
        <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-500">
          Illustrative demonstration reviews
        </span>
      </div>

      {/* Rating Summary + Distribution */}
      <div className="grid grid-cols-1 gap-6 rounded-2xl border border-slate-200/85 bg-white p-6 shadow-card sm:grid-cols-12">
        <div className="flex flex-col items-center justify-center border-b border-slate-100 pb-4 sm:col-span-4 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-6">
          <span className="font-display text-4xl font-bold text-ink">
            {data.agent.rating.toFixed(1)}
          </span>
          <div className="mt-1.5 flex items-center gap-0.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                className="h-4 w-4 fill-amber-400 text-amber-400"
              />
            ))}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {data.agent.reviewCountLabel}+ demo reviews
          </p>
        </div>

        <div className="space-y-2 sm:col-span-8">
          {data.ratingDistribution.map((row) => (
            <div key={row.stars} className="flex items-center gap-3 text-xs">
              <span className="w-10 font-medium text-slate-600">
                {row.stars} ★
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-forge to-forge-bright"
                  style={{ width: `${row.percentage}%` }}
                />
              </div>
              <span className="w-9 text-right text-slate-500">
                {row.percentage}%
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Review List */}
      <div className="space-y-3.5">
        {data.reviews.map((review) => {
          const isHelpful = helpfulIds.includes(review.id)
          const count = review.helpfulCount + (isHelpful ? 1 : 0)

          return (
            <article
              key={review.id}
              className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-display text-sm font-semibold text-ink">
                    {review.author}
                  </p>
                  <p className="text-xs text-slate-500">
                    {review.role} · {review.date}
                  </p>
                </div>

                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={cn(
                        'h-3.5 w-3.5',
                        i < review.rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'fill-slate-200 text-slate-200'
                      )}
                    />
                  ))}
                </div>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                {review.comment}
              </p>

              <div className="mt-3.5 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => toggleHelpful(review.id)}
                  aria-pressed={isHelpful}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
                    isHelpful
                      ? 'border-emerald-200 bg-emerald-50 text-forge'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-200 hover:text-forge'
                  )}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  <span>Helpful ({count})</span>
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
