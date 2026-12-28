import { ArrowLeft, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface PaginationProps {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
}: PaginationProps) {
  if (totalPages <= 1) return null

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1)

  return (
    <nav
      className="mt-8 flex flex-wrap items-center justify-center gap-2"
      aria-label="Marketplace pagination"
    >
      <button
        type="button"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
        className={cn(
          'inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium transition-colors',
          currentPage <= 1
            ? 'border-slate-200/70 bg-slate-50 text-slate-300 cursor-not-allowed'
            : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:text-forge cursor-pointer'
        )}
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Previous
      </button>

      {pages.map((page) => {
        const active = page === currentPage
        return (
          <button
            key={page}
            type="button"
            onClick={() => onPageChange(page)}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex h-9 w-9 items-center justify-center rounded-xl text-xs font-semibold transition-all cursor-pointer',
              active
                ? 'bg-forge text-on-primary shadow-[0_6px_16px_-4px_rgba(48,67,230,0.5)]'
                : 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:text-forge'
            )}
          >
            {page}
          </button>
        )
      })}

      <button
        type="button"
        disabled={currentPage >= totalPages}
        onClick={() => onPageChange(currentPage + 1)}
        className={cn(
          'inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium transition-colors',
          currentPage >= totalPages
            ? 'border-slate-200/70 bg-slate-50 text-slate-300 cursor-not-allowed'
            : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:text-forge cursor-pointer'
        )}
      >
        Next
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </nav>
  )
}
