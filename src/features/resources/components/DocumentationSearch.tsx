import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Code2,
  HelpCircle,
  PlayCircle,
  Search,
  X,
} from 'lucide-react'
import { MOCK_ENDPOINTS } from '@/features/integrations/data/mockEndpointData'
import { DOCUMENTATION_ARTICLES } from '@/features/resources/data/documentationData'
import { FAQ_ITEMS } from '@/features/resources/data/faqData'
import { POPULAR_TUTORIALS } from '@/features/resources/data/tutorialData'

interface SearchHit {
  id: string
  type: 'Doc' | 'Tutorial' | 'API' | 'FAQ'
  title: string
  subtitle: string
  to: string
}

export function DocumentationSearch() {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
        setOpen(true)
      } else if (e.key === 'Escape') {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  const results = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []

    const hits: SearchHit[] = []

    for (const doc of DOCUMENTATION_ARTICLES) {
      if (
        doc.title.toLowerCase().includes(q) ||
        doc.description.toLowerCase().includes(q)
      ) {
        hits.push({
          id: `doc-${doc.slug}`,
          type: 'Doc',
          title: doc.title,
          subtitle: doc.description,
          to: `/dev/resources/docs/${doc.slug}`,
        })
      }
    }

    for (const tut of POPULAR_TUTORIALS) {
      if (
        tut.title.toLowerCase().includes(q) ||
        tut.description.toLowerCase().includes(q)
      ) {
        hits.push({
          id: `tut-${tut.slug}`,
          type: 'Tutorial',
          title: tut.title,
          subtitle: `${tut.level} · ${tut.duration}`,
          to: `/dev/resources/tutorials/${tut.slug}`,
        })
      }
    }

    for (const ep of MOCK_ENDPOINTS) {
      if (
        ep.path.toLowerCase().includes(q) ||
        ep.description.toLowerCase().includes(q)
      ) {
        hits.push({
          id: `ep-${ep.id}`,
          type: 'API',
          title: `${ep.method} ${ep.path}`,
          subtitle: ep.description,
          to: '/dev/integrations',
        })
      }
    }

    for (const faq of FAQ_ITEMS) {
      if (
        faq.question.toLowerCase().includes(q) ||
        faq.answer.toLowerCase().includes(q)
      ) {
        hits.push({
          id: faq.id,
          type: 'FAQ',
          title: faq.question,
          subtitle: faq.answer,
          to: '/dev/resources/faq',
        })
      }
    }

    return hits.slice(0, 8)
  }, [query])

  return (
    <div ref={containerRef} className="relative w-full max-w-xl">
      <div className="flex items-center rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2 shadow-card focus-within:border-forge focus-within:ring-2 focus-within:ring-emerald-100">
        <Search className="mr-2.5 h-4 w-4 shrink-0 text-slate-400" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          placeholder="Search documentation, guides, tutorials, APIs..."
          aria-label="Search documentation, guides, tutorials, and APIs"
          className="h-7 min-w-0 flex-1 bg-transparent text-xs text-ink placeholder:text-slate-400 focus:outline-none sm:text-sm"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="mr-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        <kbd className="hidden rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-500 sm:inline-block">
          Ctrl + K
        </kbd>
      </div>

      {open && query.trim().length > 0 && (
        <div className="absolute left-0 right-0 z-40 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
          {results.length === 0 ? (
            <div className="p-5 text-center text-xs text-slate-500">
              No matching documentation, tutorials, endpoints, or FAQs found for{' '}
              <strong>“{query}”</strong>.
            </div>
          ) : (
            <ul className="max-h-72 space-y-1 overflow-y-auto">
              {results.map((hit) => (
                <li key={hit.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      navigate(hit.to)
                    }}
                    className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-emerald-50/70 cursor-pointer"
                  >
                    <span className="mt-0.5 shrink-0 text-forge">
                      {hit.type === 'Doc' ? (
                        <BookOpen className="h-3.5 w-3.5" />
                      ) : hit.type === 'Tutorial' ? (
                        <PlayCircle className="h-3.5 w-3.5" />
                      ) : hit.type === 'API' ? (
                        <Code2 className="h-3.5 w-3.5" />
                      ) : (
                        <HelpCircle className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-display text-xs font-semibold text-ink">
                          {hit.title}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold uppercase text-slate-500">
                          {hit.type}
                        </span>
                      </div>
                      <p className="truncate text-xs text-slate-500">
                        {hit.subtitle}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
