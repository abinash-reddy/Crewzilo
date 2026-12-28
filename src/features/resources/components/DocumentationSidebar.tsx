import { Link } from 'react-router-dom'
import { DOCUMENTATION_ARTICLES } from '@/features/resources/data/documentationData'
import { cn } from '@/lib/utils'

export function DocumentationSidebar({ activeSlug }: { activeSlug: string }) {
  return (
    <aside className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card">
      <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-500">
        Documentation Library
      </h3>
      <nav className="mt-3 space-y-1" aria-label="Documentation articles">
        {DOCUMENTATION_ARTICLES.map((doc) => {
          const active = doc.slug === activeSlug
          return (
            <Link
              key={doc.slug}
              to={`/dev/resources/docs/${doc.slug}`}
              className={cn(
                'block rounded-xl px-3 py-2 text-xs font-medium transition-colors',
                active
                  ? 'bg-emerald-50 font-semibold text-forge'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-ink'
              )}
            >
              {doc.title}
            </Link>
          )
        })}
      </nav>
    </aside>
  )
}
