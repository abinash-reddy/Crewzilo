import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CheckCircle2, Circle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LEARNING_PATHS } from '@/features/resources/data/learningPathData'
import { useResourcesStore } from '@/features/resources/store/useResourcesStore'

export function LearningPathDetails({ slug }: { slug?: string }) {
  const path =
    LEARNING_PATHS.find((p) => p.slug === slug) ?? LEARNING_PATHS[0]

  const completedModules = useResourcesStore(
    (s) => s.completedModulesByPath[path.slug] ?? []
  )
  const toggleModuleComplete = useResourcesStore((s) => s.toggleModuleComplete)
  const getPathProgressPct = useResourcesStore((s) => s.getPathProgressPct)

  const [activeIdx, setActiveIdx] = useState(0)
  const currentModule = path.modules[activeIdx] ?? path.modules[0]
  const pct = getPathProgressPct(path.slug)

  return (
    <div className="space-y-6">
      <Link
        to="/dev/resources"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-forge hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Developer Resources
      </Link>

      <div className="rounded-2xl border border-slate-200/85 bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-forge">
              {path.level} · {path.modulesCount} Modules · {path.estimatedTime}
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold text-ink">
              {path.title}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Learning progress is saved locally in browser storage (sample
              tracking).
            </p>
          </div>

          <div className="w-40">
            <div className="flex justify-between text-xs font-semibold">
              <span>Progress</span>
              <span className="text-forge">{pct}%</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-forge to-forge-bright transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Objectives */}
        <div className="mt-4">
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-500">
            Learning Objectives
          </h3>
          <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
            {path.objectives.map((obj) => (
              <li key={obj} className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-forge-bright" />
                {obj}
              </li>
            ))}
          </ul>
        </div>

        {/* Module List & Active Lesson */}
        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-5">
            {path.modules.map((mod, idx) => {
              const done = completedModules.includes(mod.id)
              const active = idx === activeIdx
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left text-xs transition-colors cursor-pointer ${
                    active
                      ? 'border-forge bg-emerald-50/70 font-semibold text-ink'
                      : 'border-slate-200/80 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-forge-bright" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-slate-300" />
                    )}
                    <span className="truncate">{mod.title}</span>
                  </span>
                  <span className="shrink-0 text-xs text-slate-400">
                    {mod.duration}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 lg:col-span-7">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-forge">
                Lesson {activeIdx + 1} of {path.modules.length} ·{' '}
                {currentModule.duration}
              </span>
              <h3 className="mt-1 font-display text-lg font-bold text-ink">
                {currentModule.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {currentModule.description}
              </p>

              <div className="mt-4">
                <Button
                  size="sm"
                  variant={
                    completedModules.includes(currentModule.id)
                      ? 'outline'
                      : 'default'
                  }
                  onClick={() =>
                    toggleModuleComplete(path.slug, currentModule.id)
                  }
                  className="text-xs"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {completedModules.includes(currentModule.id)
                    ? 'Completed (Click to Undo)'
                    : 'Mark Lesson Complete'}
                </Button>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-200/70 pt-3">
              <Button
                variant="outline"
                size="sm"
                disabled={activeIdx <= 0}
                onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                className="h-8 text-xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Previous Lesson
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={activeIdx >= path.modules.length - 1}
                onClick={() =>
                  setActiveIdx((i) => Math.min(path.modules.length - 1, i + 1))
                }
                className="h-8 text-xs"
              >
                Next Lesson
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
