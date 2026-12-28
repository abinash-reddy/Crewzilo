import type { FormEvent } from 'react'
import { Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface MarketplaceSearchProps {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
}

export function MarketplaceSearch({
  value,
  onChange,
  onSubmit,
}: MarketplaceSearchProps) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    onSubmit()
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex w-full max-w-2xl items-center rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-[0_8px_28px_-8px_rgba(48,67,230,0.16)] transition-shadow focus-within:border-forge/60 focus-within:ring-4 focus-within:ring-forge/10"
    >
      <Search
        className="ml-3 h-4 w-4 shrink-0 text-slate-400 sm:ml-4 sm:h-5 sm:w-5"
        aria-hidden="true"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder='Search agents, e.g. "Research Agent", "Code Generator"...'
        aria-label="Search AI agents"
        className="h-11 min-w-0 flex-1 bg-transparent px-3 text-sm text-ink placeholder:text-slate-400 focus:outline-none sm:text-[15px]"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="mr-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      )}
      <Button
        type="submit"
        className="h-10 shrink-0 rounded-xl bg-gradient-to-r from-forge to-forge-deep px-5 text-sm font-medium text-on-primary sm:px-6"
      >
        Search
      </Button>
    </form>
  )
}
