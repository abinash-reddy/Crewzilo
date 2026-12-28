import { Link } from 'react-router-dom'
import { CheckCircle2, Play } from 'lucide-react'
import { useResourcesStore } from '@/features/resources/store/useResourcesStore'
import type { TutorialItem } from '@/features/resources/types/resourcesTypes'
import { cn } from '@/lib/utils'

export function TutorialCard({ tutorial }: { tutorial: TutorialItem }) {
  const completedTutorials = useResourcesStore((s) => s.completedTutorials)
  const isDone = completedTutorials.includes(tutorial.slug)

  const badgeStyle =
    tutorial.level === 'Beginner'
      ? 'bg-emerald-50 text-forge-bright'
      : tutorial.level === 'Intermediate'
        ? 'bg-emerald-50 text-forge'
        : 'bg-amber-50 text-amber-700'

  return (
    <Link
      to={`/dev/resources/tutorials/${tutorial.slug}`}
      className="group flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-2.5 transition-all hover:border-emerald-200 hover:bg-white hover:shadow-2xs"
    >
      <div className="flex min-w-0 items-center gap-3">
        {/* Designed Thumbnail Placeholder */}
        <div className="relative flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-forge/20 via-emerald-100 to-teal-100">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-forge shadow-2xs transition-transform group-hover:scale-110">
            <Play className="h-3.5 w-3.5 fill-current" />
          </span>
          <span className="absolute bottom-1 right-1 rounded bg-slate-900/75 px-1 py-0.5 font-mono text-xs font-semibold text-white">
            {tutorial.duration}
          </span>
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="truncate font-display text-xs font-semibold text-ink group-hover:text-forge">
              {tutorial.title}
            </p>
            {isDone && (
              <CheckCircle2
                className="h-3.5 w-3.5 shrink-0 text-forge-bright"
                aria-label="Completed"
              />
            )}
          </div>
          <p className="truncate text-xs text-slate-500">
            {tutorial.description}
          </p>
        </div>
      </div>

      <span
        className={cn(
          'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold',
          badgeStyle
        )}
      >
        {tutorial.level}
      </span>
    </Link>
  )
}
