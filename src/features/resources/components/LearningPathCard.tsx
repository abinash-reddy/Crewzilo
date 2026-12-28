import { Link } from 'react-router-dom'
import { Bot, Code2, Workflow } from 'lucide-react'
import { CardanoMark } from '@/components/BrandLogo'
import { useResourcesStore } from '@/features/resources/store/useResourcesStore'
import type { LearningPathItem } from '@/features/resources/types/resourcesTypes'

export function LearningPathCard({ path }: { path: LearningPathItem }) {
  const getPathProgressPct = useResourcesStore((s) => s.getPathProgressPct)
  const pct = getPathProgressPct(path.slug)

  const icon =
    path.slug === 'ai-agent-development' ? (
      <Bot className="h-4 w-4 text-forge-bright" />
    ) : path.slug === 'workflow-automation' ? (
      <Workflow className="h-4 w-4 text-forge" />
    ) : path.slug === 'api-integration' ? (
      <Code2 className="h-4 w-4 text-forge" />
    ) : (
      <CardanoMark className="h-4 w-4 text-forge" />
    )

  return (
    <Link
      to={`/dev/resources/learning-paths/${path.slug}`}
      className="group flex flex-col justify-between rounded-xl border border-slate-200/85 bg-slate-50/50 p-3.5 transition-all hover:border-emerald-200 hover:bg-white hover:shadow-card"
    >
      <div>
        <div className="flex items-start gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white">
            {icon}
          </span>
          <div className="min-w-0">
            <h3 className="truncate font-display text-xs font-bold text-ink group-hover:text-forge">
              {path.title}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {path.level} · {path.modulesCount} Modules · {path.estimatedTime}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-3">
        <div className="flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200/80">
            <div
              className="h-full rounded-full bg-gradient-to-r from-forge to-forge-bright transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-xs font-bold text-ink">{pct}%</span>
        </div>
        <p className="mt-1.5 text-xs font-semibold text-forge">
          Continue Learning →
        </p>
      </div>
    </Link>
  )
}
