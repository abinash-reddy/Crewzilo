import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Clock, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DocumentationSidebar } from '@/features/resources/components/DocumentationSidebar'
import { DOCUMENTATION_ARTICLES } from '@/features/resources/data/documentationData'

export function DocumentationArticle({ slug }: { slug?: string }) {
  const index = DOCUMENTATION_ARTICLES.findIndex((d) => d.slug === slug)
  const safeIdx = index >= 0 ? index : 0
  const article = DOCUMENTATION_ARTICLES[safeIdx]
  const prevArticle =
    safeIdx > 0 ? DOCUMENTATION_ARTICLES[safeIdx - 1] : null
  const nextArticle =
    safeIdx < DOCUMENTATION_ARTICLES.length - 1
      ? DOCUMENTATION_ARTICLES[safeIdx + 1]
      : null

  const related = DOCUMENTATION_ARTICLES.filter((d) =>
    article.relatedSlugs.includes(d.slug)
  )

  return (
    <div className="space-y-5">
      <Link
        to="/dev/resources"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-forge hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Developer Resources
      </Link>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <DocumentationSidebar activeSlug={article.slug} />
        </div>

        <article className="rounded-2xl border border-slate-200/85 bg-white p-6 shadow-card lg:col-span-9 sm:p-8">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-forge">
              {article.category}
            </span>
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Clock className="h-3.5 w-3.5" />
              {article.readingTime}
            </span>
          </div>

          <h2 className="mt-3 font-display text-2xl font-bold text-ink sm:text-3xl">
            {article.title}
          </h2>
          <p className="mt-2 text-sm text-slate-600">{article.description}</p>

          {/* Table of Contents */}
          <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50/70 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              On this page
            </p>
            <ul className="mt-2 space-y-1 text-xs">
              {article.sections.map((sec) => (
                <li key={sec.id}>
                  <a
                    href={`#${sec.id}`}
                    className="font-medium text-forge hover:underline"
                  >
                    {sec.heading}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Sections */}
          <div className="mt-6 space-y-6">
            {article.sections.map((sec) => (
              <section key={sec.id} id={sec.id} className="space-y-2.5">
                <h3 className="font-display text-lg font-bold text-ink">
                  {sec.heading}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  {sec.body}
                </p>

                {sec.codeSnippet && (
                  <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-xs text-emerald-300">
                    <code>{sec.codeSnippet}</code>
                  </pre>
                )}

                {sec.callout && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3.5 text-xs text-slate-700">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-forge" />
                    <span>{sec.callout}</span>
                  </div>
                )}
              </section>
            ))}
          </div>

          {/* Related Articles */}
          {related.length > 0 && (
            <div className="mt-8 border-t border-slate-100 pt-5">
              <p className="font-display text-xs font-bold uppercase tracking-wider text-slate-500">
                Related Articles
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {related.map((rel) => (
                  <Link
                    key={rel.slug}
                    to={`/dev/resources/docs/${rel.slug}`}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ink hover:border-emerald-200 hover:text-forge"
                  >
                    {rel.title}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Previous / Next Navigation */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            {prevArticle ? (
              <Link to={`/dev/resources/docs/${prevArticle.slug}`}>
                <Button variant="outline" size="sm" className="text-xs">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  {prevArticle.title}
                </Button>
              </Link>
            ) : (
              <span />
            )}
            {nextArticle && (
              <Link to={`/dev/resources/docs/${nextArticle.slug}`}>
                <Button variant="outline" size="sm" className="text-xs">
                  {nextArticle.title}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            )}
          </div>
        </article>
      </div>
    </div>
  )
}
