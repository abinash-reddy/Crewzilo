import { Link } from 'react-router-dom'
import { GraduationCap } from 'lucide-react'
import { LearningPathCard } from '@/features/resources/components/LearningPathCard'
import { LEARNING_PATHS } from '@/features/resources/data/learningPathData'

export function LearningPathGrid({ showAllLink = true }: { showAllLink?: boolean }) {
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex items-center justify-between gap-2 pb-3">
          <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink">
            <GraduationCap className="h-4 w-4 text-forge" />
            Learning Paths{' '}
            <span className="font-normal text-xs text-slate-400">
              (Sample progress)
            </span>
          </span>

          {showAllLink && (
            <Link
              to="/dev/resources/learning-paths"
              className="text-xs font-semibold text-forge hover:underline"
            >
              View All Paths →
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {LEARNING_PATHS.map((path) => (
            <LearningPathCard key={path.slug} path={path} />
          ))}
        </div>
      </div>
    </div>
  )
}
