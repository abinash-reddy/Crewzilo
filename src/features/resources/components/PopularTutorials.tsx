import { Link } from 'react-router-dom'
import { Flame } from 'lucide-react'
import { TutorialCard } from '@/features/resources/components/TutorialCard'
import { POPULAR_TUTORIALS } from '@/features/resources/data/tutorialData'

export function PopularTutorials({ showAllLink = true }: { showAllLink?: boolean }) {
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex items-center justify-between gap-2 pb-3">
          <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink">
            <Flame className="h-4 w-4 text-forge" />
            Popular Tutorials
          </span>

          {showAllLink && (
            <Link
              to="/dev/resources/tutorials"
              className="text-xs font-semibold text-forge hover:underline"
            >
              View All →
            </Link>
          )}
        </div>

        <div className="space-y-2.5">
          {POPULAR_TUTORIALS.map((tut) => (
            <TutorialCard key={tut.slug} tutorial={tut} />
          ))}
        </div>
      </div>
    </div>
  )
}
