import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronUp, HelpCircle, Search } from 'lucide-react'
import { FAQ_ITEMS } from '@/features/resources/data/faqData'

export function FAQSection({
  showAll = false,
  showSearch = false,
}: {
  showAll?: boolean
  showSearch?: boolean
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = FAQ_ITEMS.filter(
      (f) =>
        !q ||
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q)
    )
    return showAll ? list : list.slice(0, 4)
  }, [search, showAll])

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex items-center justify-between gap-2 pb-3">
          <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink">
            <HelpCircle className="h-4 w-4 text-forge" />
            FAQs
          </span>

          {!showAll && (
            <Link
              to="/dev/resources/faq"
              className="text-xs font-semibold text-forge hover:underline"
            >
              View All →
            </Link>
          )}
        </div>

        {showSearch && (
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter FAQs..."
              className="h-8 w-full rounded-lg border border-slate-200 pl-8 pr-2 text-xs outline-none focus:border-forge"
            />
          </div>
        )}

        <div className="divide-y divide-slate-100">
          {filtered.map((item) => {
            const isOpen = openId === item.id
            return (
              <div key={item.id} className="py-2">
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-2 py-1 text-left text-xs font-semibold text-ink hover:text-forge cursor-pointer"
                >
                  <span>{item.question}</span>
                  {isOpen ? (
                    <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  )}
                </button>
                {isOpen && (
                  <p className="mt-1.5 pb-1 text-xs leading-relaxed text-slate-600">
                    {item.answer}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
