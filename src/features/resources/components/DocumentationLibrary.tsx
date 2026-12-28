import { Link } from 'react-router-dom'
import {
  Bot,
  ChevronRight,
  Coins,
  FileText,
  Layers,
  ShieldCheck,
  Workflow,
} from 'lucide-react'
import { DOCUMENTATION_ARTICLES } from '@/features/resources/data/documentationData'

const DOC_ICONS = [FileText, Bot, Workflow, Layers, Coins, ShieldCheck]

export function DocumentationLibrary() {
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex items-center gap-2 pb-3">
          <FileText className="h-4 w-4 text-forge" />
          <h2 className="font-display text-sm font-bold text-ink">
            Documentation
          </h2>
        </div>

        <div className="divide-y divide-slate-100">
          {DOCUMENTATION_ARTICLES.map((doc, idx) => {
            const Icon = DOC_ICONS[idx] ?? FileText
            return (
              <Link
                key={doc.slug}
                to={`/dev/resources/docs/${doc.slug}`}
                className="group flex items-center justify-between gap-2 py-2.5 transition-colors hover:text-forge"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50/80 text-forge">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-xs font-semibold text-ink group-hover:text-forge">
                      {doc.title}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {doc.description}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
