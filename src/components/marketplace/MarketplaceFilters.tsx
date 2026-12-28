import { useState } from 'react'
import { ChevronDown, ChevronUp, SlidersHorizontal, Star, X } from 'lucide-react'
import {
  CATEGORY_OPTIONS,
  PRICING_OPTIONS,
  RATING_OPTIONS,
  type MarketplaceCategory,
  type PricingFilter,
} from '@/data/mockAgents'
import { cn } from '@/lib/utils'

interface MarketplaceFiltersProps {
  selectedCategories: MarketplaceCategory[]
  onToggleCategory: (category: MarketplaceCategory) => void
  selectedPricing: PricingFilter[]
  onTogglePricing: (pricing: PricingFilter) => void
  minRating: number
  onSelectMinRating: (rating: number) => void
  onClearAll: () => void
  hasActiveFilters: boolean
  mobileOpen?: boolean
  onCloseMobile?: () => void
  /**
   * Live agent counts keyed by category label ('All Categories' = total).
   * When omitted the illustrative demo counts are shown.
   */
  categoryCounts?: Record<string, number> | null
  /** Live mode has no per-pricing counts; hide the demo figures. */
  showPricingCounts?: boolean
}

function FilterContent({
  selectedCategories,
  onToggleCategory,
  selectedPricing,
  onTogglePricing,
  minRating,
  onSelectMinRating,
  onClearAll,
  hasActiveFilters,
  categoryCounts,
  showPricingCounts = true,
}: Omit<MarketplaceFiltersProps, 'mobileOpen' | 'onCloseMobile'>) {
  const [openSections, setOpenSections] = useState({
    categories: true,
    pricing: true,
    rating: true,
  })

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const isAllCategories = selectedCategories.length === 0

  return (
    <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-forge" />
          <h2 className="font-display text-sm font-semibold text-ink">
            Filters
          </h2>
        </div>
        <button
          type="button"
          onClick={onClearAll}
          disabled={!hasActiveFilters}
          className={cn(
            'text-xs font-semibold transition-colors cursor-pointer',
            hasActiveFilters
              ? 'text-forge hover:text-forge-deep'
              : 'text-slate-300 cursor-not-allowed'
          )}
        >
          Clear All
        </button>
      </div>

      {/* Categories Section */}
      <div className="border-b border-slate-100 py-4">
        <button
          type="button"
          onClick={() => toggleSection('categories')}
          className="flex w-full items-center justify-between text-left cursor-pointer"
          aria-expanded={openSections.categories}
        >
          <span className="font-display text-xs font-semibold text-slate-800">
            Categories
          </span>
          {openSections.categories ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {openSections.categories && (
          <div className="mt-3 space-y-2.5">
            {CATEGORY_OPTIONS.map((cat) => {
              const checked =
                cat.label === 'All Categories'
                  ? isAllCategories
                  : selectedCategories.includes(cat.label)

              return (
                <label
                  key={cat.label}
                  className="flex cursor-pointer items-center justify-between gap-2 text-xs text-slate-700 hover:text-ink"
                >
                  <span className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleCategory(cat.label)}
                      className="h-4 w-4 rounded border-slate-300 text-forge accent-forge focus:ring-forge"
                    />
                    <span className={checked ? 'font-medium text-ink' : ''}>
                      {cat.label}
                    </span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    ({categoryCounts ? (categoryCounts[cat.label] ?? 0).toLocaleString() : cat.demoCount})
                  </span>
                </label>
              )
            })}
          </div>
        )}
      </div>

      {/* Pricing Section */}
      <div className="border-b border-slate-100 py-4">
        <button
          type="button"
          onClick={() => toggleSection('pricing')}
          className="flex w-full items-center justify-between text-left cursor-pointer"
          aria-expanded={openSections.pricing}
        >
          <span className="font-display text-xs font-semibold text-slate-800">
            Pricing
          </span>
          {openSections.pricing ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {openSections.pricing && (
          <div className="mt-3 space-y-2.5">
            {PRICING_OPTIONS.map((option) => {
              const checked = selectedPricing.includes(option.label)
              return (
                <label
                  key={option.label}
                  className="flex cursor-pointer items-center justify-between gap-2 text-xs text-slate-700 hover:text-ink"
                >
                  <span className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onTogglePricing(option.label)}
                      className="h-4 w-4 rounded border-slate-300 text-forge accent-forge focus:ring-forge"
                    />
                    <span className={checked ? 'font-medium text-ink' : ''}>
                      {option.label}
                    </span>
                  </span>
                  {showPricingCounts && (
                    <span className="text-[11px] text-slate-400">
                      ({option.demoCount})
                    </span>
                  )}
                </label>
              )
            })}
          </div>
        )}
      </div>

      {/* Rating Section */}
      <div className="pt-4">
        <button
          type="button"
          onClick={() => toggleSection('rating')}
          className="flex w-full items-center justify-between text-left cursor-pointer"
          aria-expanded={openSections.rating}
        >
          <span className="font-display text-xs font-semibold text-slate-800">
            Rating
          </span>
          {openSections.rating ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {openSections.rating && (
          <div className="mt-3 space-y-2.5">
            {RATING_OPTIONS.map((opt) => {
              const checked = minRating === opt.minRating
              return (
                <label
                  key={opt.label}
                  className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700 hover:text-ink"
                >
                  <input
                    type="radio"
                    name="marketplace-rating"
                    checked={checked}
                    onChange={() => onSelectMinRating(opt.minRating)}
                    className="h-4 w-4 border-slate-300 text-forge accent-forge focus:ring-forge"
                  />
                  {opt.starsCount > 0 && (
                    <span className="flex items-center gap-0.5" aria-hidden="true">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          className={cn(
                            'h-3 w-3',
                            idx < opt.starsCount
                              ? 'fill-amber-400 text-amber-400'
                              : 'fill-slate-200 text-slate-200'
                          )}
                        />
                      ))}
                    </span>
                  )}
                  <span className={checked ? 'font-medium text-ink' : ''}>
                    {opt.label}
                  </span>
                </label>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export function MarketplaceFilters(props: MarketplaceFiltersProps) {
  const { mobileOpen = false, onCloseMobile, ...filterProps } = props

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">
        <div className="sticky top-24">
          <FilterContent {...filterProps} />
        </div>
      </aside>

      {/* Mobile Filter Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Marketplace Filters"
        >
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col overflow-y-auto bg-slate-50 p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-sm font-semibold text-ink">
                Filter AI Agents
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close filters"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <FilterContent {...filterProps} />
            <button
              type="button"
              onClick={onCloseMobile}
              className="mt-4 w-full rounded-xl bg-gradient-to-r from-forge to-forge-deep py-2.5 text-sm font-medium text-on-primary shadow-sm"
            >
              Show Results
            </button>
          </div>
        </div>
      )}
    </>
  )
}
