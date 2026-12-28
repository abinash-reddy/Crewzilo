import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react'
import { AgentGrid } from '@/components/marketplace/AgentGrid'
import { CategoryTabs } from '@/components/marketplace/CategoryTabs'
import { EmptyState } from '@/components/marketplace/EmptyState'
import { MarketplaceFilters } from '@/components/marketplace/MarketplaceFilters'
import { MarketplaceHero } from '@/components/marketplace/MarketplaceHero'
import { MarketplaceToolbar } from '@/components/marketplace/MarketplaceToolbar'
import { Pagination } from '@/components/marketplace/Pagination'
import { SiteFooter } from '@/components/landing/SiteFooter'
import { SiteHeader } from '@/components/landing/SiteHeader'
import {
  MOCK_MARKETPLACE_AGENTS,
  type MarketplaceCategory,
  type PricingFilter,
  type SortOption,
} from '@/data/mockAgents'
import { toApiPricing, toApiSort } from '@/features/agents/adapters/marketplaceAdapters'
import { useFavorites } from '@/features/agents/hooks/useFavorites'
import { useMarketplaceListing } from '@/features/agents/hooks/useMarketplaceListing'

const ITEMS_PER_PAGE = 6
const LIVE_PAGE_SIZE = 12

export function MarketplacePage() {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategories, setSelectedCategories] = useState<
    MarketplaceCategory[]
  >([])
  const [selectedPricing, setSelectedPricing] = useState<PricingFilter[]>([])
  const [minRating, setMinRating] = useState<number>(0)
  const [sortBy, setSortBy] = useState<SortOption>('popular')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [favorites, setFavorites] = useState<string[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  // 'live' reads the backend; 'demo' is the illustrative catalogue, opt-in only.
  const [dataMode, setDataMode] = useState<'live' | 'demo'>('live')
  const isLive = dataMode === 'live'
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const navigate = useNavigate()
  const location = useLocation()

  const listingsTopRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300)
    return () => clearTimeout(t)
  }, [searchQuery])

  const liveParams = useMemo(
    () => ({
      page: currentPage,
      limit: LIVE_PAGE_SIZE,
      search: debouncedSearch || undefined,
      categories: selectedCategories.map((c) => c.toLowerCase()),
      pricing: toApiPricing(selectedPricing),
      minRating: minRating > 0 ? minRating : undefined,
      sort: toApiSort(sortBy),
    }),
    [currentPage, debouncedSearch, selectedCategories, selectedPricing, minRating, sortBy]
  )
  const live = useMarketplaceListing(liveParams, isLive)
  const liveFavorites = useFavorites(isLive)

  const handleToggleCategory = (category: MarketplaceCategory) => {
    setCurrentPage(1)
    if (category === 'All Categories') {
      setSelectedCategories([])
      return
    }
    setSelectedCategories((prev) =>
      prev.includes(category)
        ? prev.filter((item) => item !== category)
        : [...prev, category]
    )
  }

  const handleSelectSingleCategoryTab = (category: MarketplaceCategory) => {
    setCurrentPage(1)
    if (category === 'All Categories') {
      setSelectedCategories([])
    } else {
      setSelectedCategories([category])
    }
  }

  const handleTogglePricing = (pricing: PricingFilter) => {
    setCurrentPage(1)
    setSelectedPricing((prev) =>
      prev.includes(pricing)
        ? prev.filter((item) => item !== pricing)
        : [...prev, pricing]
    )
  }

  const handleSelectMinRating = (rating: number) => {
    setCurrentPage(1)
    setMinRating(rating)
  }

  const handleClearAll = () => {
    setSearchQuery('')
    setSelectedCategories([])
    setSelectedPricing([])
    setMinRating(0)
    setSortBy('popular')
    setCurrentPage(1)
  }

  const handleToggleFavorite = (id: string) => {
    if (isLive) {
      if (!liveFavorites.signedIn) {
        navigate('/auth/signin', { state: { from: location } })
        return
      }
      void liveFavorites.toggle(id)
      return
    }
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    selectedCategories.length > 0 ||
    selectedPricing.length > 0 ||
    minRating > 0

  const filteredAndSortedAgents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()

    const filtered = MOCK_MARKETPLACE_AGENTS.filter((agent) => {
      // Search by name, description, tags, or category
      const matchesSearch =
        !q ||
        agent.name.toLowerCase().includes(q) ||
        agent.description.toLowerCase().includes(q) ||
        agent.category.toLowerCase().includes(q) ||
        agent.tags.some((t) => t.toLowerCase().includes(q))

      // Category filter
      const matchesCategory =
        selectedCategories.length === 0 ||
        selectedCategories.includes(agent.category)

      // Pricing filter
      const matchesPricing =
        selectedPricing.length === 0 ||
        selectedPricing.some((p) =>
          p === 'Free'
            ? agent.pricingModel === 'Free'
            : agent.pricingModel === 'Pay per use (C402)'
        )

      // Minimum rating filter
      const matchesRating = agent.rating >= minRating

      return (
        matchesSearch && matchesCategory && matchesPricing && matchesRating
      )
    })

    return [...filtered].sort((a, b) => {
      if (sortBy === 'highest-rated') {
        return b.rating - a.rating || b.popularityScore - a.popularityScore
      }
      if (sortBy === 'newest') {
        return b.createdAtOrder - a.createdAtOrder
      }
      return b.popularityScore - a.popularityScore
    })
  }, [searchQuery, selectedCategories, selectedPricing, minRating, sortBy])

  const demoTotalPages = Math.max(
    1,
    Math.ceil(filteredAndSortedAgents.length / ITEMS_PER_PAGE)
  )
  const totalPages = isLive ? live.totalPages : demoTotalPages
  const safePage = Math.min(currentPage, totalPages)

  const demoPageAgents = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE
    return filteredAndSortedAgents.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredAndSortedAgents, safePage])

  const paginatedAgents = isLive ? live.items : demoPageAgents
  const totalMatches = isLive ? live.total : filteredAndSortedAgents.length
  const favoriteIds = isLive ? liveFavorites.ids : favorites

  const switchMode = (mode: 'live' | 'demo') => {
    setDataMode(mode)
    setCurrentPage(1)
  }

  const activeCategoryTab: MarketplaceCategory | 'Multiple' =
    selectedCategories.length === 0
      ? 'All Categories'
      : selectedCategories.length === 1
        ? selectedCategories[0]
        : 'Multiple'

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
    listingsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="min-h-screen bg-bg text-ink">
      <SiteHeader />

      <main>
        <MarketplaceHero
          searchQuery={searchQuery}
          onSearchChange={(val) => {
            setSearchQuery(val)
            setCurrentPage(1)
          }}
          onSearchSubmit={() => {
            setCurrentPage(1)
            listingsTopRef.current?.scrollIntoView({
              behavior: 'smooth',
              block: 'start',
            })
          }}
        />

        <section
          ref={listingsTopRef}
          className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10"
        >
          <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
            {/* Left Sidebar: Filters */}
            <MarketplaceFilters
              selectedCategories={selectedCategories}
              onToggleCategory={handleToggleCategory}
              selectedPricing={selectedPricing}
              onTogglePricing={handleTogglePricing}
              minRating={minRating}
              onSelectMinRating={handleSelectMinRating}
              onClearAll={handleClearAll}
              hasActiveFilters={hasActiveFilters}
              mobileOpen={mobileFiltersOpen}
              onCloseMobile={() => setMobileFiltersOpen(false)}
              categoryCounts={isLive ? live.categoryCounts : null}
              showPricingCounts={!isLive}
            />

            {/* Right Content: Listings */}
            <div className="min-w-0 flex-1">
              <MarketplaceToolbar
                totalMatches={totalMatches}
                isLive={isLive}
                isFiltered={hasActiveFilters}
                sortBy={sortBy}
                onSortChange={(sort) => {
                  setSortBy(sort)
                  setCurrentPage(1)
                }}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                onOpenMobileFilters={() => setMobileFiltersOpen(true)}
              />

              <div className="mt-5">
                <CategoryTabs
                  activeCategory={activeCategoryTab}
                  onSelectCategory={handleSelectSingleCategoryTab}
                />
              </div>

              {!isLive && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-800">
                  <span>Demo catalogue: illustrative listings, ratings and prices. Favourites here are not saved.</span>
                  <button type="button" onClick={() => switchMode('live')} className="cursor-pointer font-semibold underline underline-offset-2">
                    Back to live marketplace
                  </button>
                </div>
              )}

              {isLive && liveFavorites.error && (
                <div
                  role="alert"
                  className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700"
                >
                  <span>{liveFavorites.error}</span>
                  <button type="button" onClick={liveFavorites.clearError} className="font-semibold cursor-pointer">
                    Dismiss
                  </button>
                </div>
              )}

              <div className="mt-6">
                {isLive && live.status === 'loading' ? (
                  <div
                    className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-500 shadow-card"
                    role="status"
                  >
                    <Loader2 className="h-4 w-4 animate-spin text-forge" />
                    Loading agents…
                  </div>
                ) : isLive && live.status === 'error' ? (
                  <div
                    role="alert"
                    className="rounded-2xl border border-rose-200 bg-white p-10 text-center shadow-card"
                  >
                    <AlertTriangle className="mx-auto h-7 w-7 text-rose-500" />
                    <h3 className="mt-3 font-display text-base font-semibold text-ink">
                      Could not load the marketplace
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">{live.error}</p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={live.retry}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-forge px-3.5 py-2 text-xs font-semibold text-on-primary cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Retry
                      </button>
                      <button
                        type="button"
                        onClick={() => switchMode('demo')}
                        className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        Browse demo catalogue
                      </button>
                    </div>
                  </div>
                ) : paginatedAgents.length === 0 ? (
                  isLive && !hasActiveFilters ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center shadow-card">
                      <h3 className="font-display text-lg font-semibold text-ink">
                        No agents have been published yet
                      </h3>
                      <p className="mt-1 text-sm text-slate-500">
                        Published public agents appear here. Create one in the Agent Studio and publish it.
                      </p>
                    </div>
                  ) : (
                    <EmptyState onClearFilters={handleClearAll} />
                  )
                ) : (
                  <AgentGrid
                    agents={paginatedAgents}
                    viewMode={viewMode}
                    favorites={favoriteIds}
                    onToggleFavorite={handleToggleFavorite}
                  />
                )}
              </div>

              {(!isLive || live.status === 'ready') && (
                <Pagination
                  currentPage={safePage}
                  totalPages={totalPages}
                  onPageChange={handlePageChange}
                />
              )}

              <p className="mt-6 text-center text-[11px] text-slate-400">
                {isLive
                  ? 'Publishing lists an agent in the marketplace. Signed-in users can run published agents; the price is shown before every paid run.'
                  : 'All agent listings, ratings, review counts, and C402 pricing examples are illustrative demonstration data.'}
              </p>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
