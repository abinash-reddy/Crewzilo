import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { POPULAR_TUTORIALS } from '@/features/resources/data/tutorialData'
import { useResourcesStore } from '@/features/resources/store/useResourcesStore'

export function TutorialDetails({ slug }: { slug?: string }) {
  const tutorial =
    POPULAR_TUTORIALS.find((t) => t.slug === slug) ?? POPULAR_TUTORIALS[0]
  const completedTutorials = useResourcesStore((s) => s.completedTutorials)
  const toggleTutorialComplete = useResourcesStore(
    (s) => s.toggleTutorialComplete
  )

  const isDone = completedTutorials.includes(tutorial.slug)
  const related = POPULAR_TUTORIALS.filter((t) =>
    tutorial.relatedSlugs.includes(t.slug)
  )

  return (
    <div className="space-y-5">
      <Link
        to="/dev/resources/tutorials"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-forge hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All Tutorials
      </Link>

      <div className="rounded-2xl border border-slate-200/85 bg-white p-6 shadow-card sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-forge">
              {tutorial.level} · {tutorial.duration} (Guided Walkthrough)
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold text-ink">
              {tutorial.title}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {tutorial.description}
            </p>
          </div>

          <Button
            size="sm"
            variant={isDone ? 'outline' : 'default'}
            onClick={() => toggleTutorialComplete(tutorial.slug)}
            className="text-xs"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {isDone ? 'Completed' : 'Mark as Completed'}
          </Button>
        </div>

        {/* Designed Walkthrough Placeholder Banner */}
        <div className="mt-5 flex h-44 flex-col items-center justify-center rounded-2xl border border-emerald-100 bg-gradient-to-br from-mint via-white to-mint">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-r from-forge to-forge-deep text-on-primary shadow-soft">
            <Play className="h-5 w-5 fill-current" />
          </span>
          <p className="mt-2.5 font-display text-xs font-semibold text-ink">
            Interactive Step-by-Step Guide ({tutorial.duration})
          </p>
          <p className="text-xs text-slate-400">
            Video player placeholder — follow the written steps below
          </p>
        </div>

        <ol className="mt-6 space-y-3">
          {tutorial.steps.map((step, idx) => (
            <li
              key={step}
              className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-sm text-slate-700"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forge font-mono text-xs font-bold text-on-primary">
                {idx + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        {related.length > 0 && (
          <div className="mt-6 border-t border-slate-100 pt-5">
            <p className="font-display text-xs font-bold uppercase tracking-wider text-slate-500">
              Related Tutorials
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {related.map((r) => (
                <Link
                  key={r.slug}
                  to={`/dev/resources/tutorials/${r.slug}`}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ink hover:border-emerald-200 hover:text-forge"
                >
                  {r.title}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
