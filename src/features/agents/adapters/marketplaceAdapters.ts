/**
 * Maps live marketplace DTOs onto the view model the existing marketplace
 * cards render, so the UI keeps its design while showing real data.
 * Nothing is invented: a missing rating stays null, counts stay real.
 */
import type { MarketplaceAgent as DemoMarketplaceAgent } from '@/data/mockAgents'
import type { AgentPricing, MarketplaceAgent, PricingTier } from '@/features/agents/api/agentsApi'

export type CardIconName = DemoMarketplaceAgent['iconName']
export type CardPricingLabel = 'Free' | 'Pay per use (C402)' | 'Custom pricing'

/** What AgentCard / AgentListItem need. Demo agents satisfy it structurally. */
export interface MarketplaceCardAgent {
  id: string
  name: string
  category: string
  description: string
  tags: string[]
  /** null = no reviews yet (live data never invents a rating). */
  rating: number | null
  reviewCountLabel: string
  pricingModel: CardPricingLabel
  /** The live price, such as "1 ADA per run". Demo listings have none. */
  priceLabel?: string
  verified: boolean
  iconName: CardIconName
  iconGradient: string
  isDemoData: boolean
}

const ICONS: readonly CardIconName[] = [
  'code',
  'file-search',
  'bar-chart',
  'headphones',
  'database',
  'megaphone',
  'layers',
  'graduation-cap',
  'shield-check',
  'sparkles',
]

/** Icons per category slug, used when the agent has no recognised icon. */
const CATEGORY_ICON: Record<string, CardIconName> = {
  coding: 'code',
  research: 'file-search',
  business: 'bar-chart',
  finance: 'database',
  marketing: 'megaphone',
  productivity: 'layers',
  education: 'graduation-cap',
}

const CATEGORY_GRADIENT: Record<string, string> = {
  coding: 'from-forge to-forge-bright',
  research: 'from-forge-bright to-[#1F93B0]',
  business: 'from-forge-bright to-[#1F93B0]',
  finance: 'from-[#F59E0B] to-[#EF6C4D]',
  marketing: 'from-[#C4506F] to-forge',
  productivity: 'from-forge-bright to-forge',
  education: 'from-[#10B981] to-forge-bright',
}

export function toCardIcon(iconName: string | null | undefined, categorySlug?: string | null): CardIconName {
  if (iconName && (ICONS as readonly string[]).includes(iconName)) return iconName as CardIconName
  return (categorySlug && CATEGORY_ICON[categorySlug]) || 'sparkles'
}

export function pricingLabel(tier: PricingTier): CardPricingLabel {
  return tier === 'free' ? 'Free' : tier === 'c402' ? 'Pay per use (C402)' : 'Custom pricing'
}

export function formatPrice(pricing: AgentPricing): string {
  if (pricing.tier === 'free') return 'Free'
  if (pricing.priceAda !== null) return `${pricing.priceAda} ADA per run`
  return pricing.tier === 'c402' ? 'C402 pay-per-use (price not set)' : 'Custom pricing'
}

export function reviewCountLabel(count: number): string {
  if (count === 0) return 'No reviews yet'
  return count === 1 ? '1 review' : `${count.toLocaleString()} reviews`
}

export function toCardAgent(agent: MarketplaceAgent): MarketplaceCardAgent {
  const slug = agent.category?.slug ?? null
  return {
    id: agent.id,
    name: agent.name,
    category: agent.category?.name ?? 'Uncategorised',
    description: agent.shortDescription,
    tags: agent.tags,
    rating: agent.stats.ratingAvg,
    reviewCountLabel: reviewCountLabel(agent.stats.reviewCount),
    pricingModel: pricingLabel(agent.pricing.tier),
    priceLabel: formatPrice(agent.pricing),
    // There is no verification programme yet: never show the badge for live data.
    verified: false,
    iconName: toCardIcon(agent.iconName, slug),
    iconGradient: (slug && CATEGORY_GRADIENT[slug]) || 'from-forge to-forge-deep',
    isDemoData: false,
  }
}

/** UI sort option → backend sort key. */
export function toApiSort(sort: 'popular' | 'highest-rated' | 'newest'): 'popular' | 'rating' | 'newest' {
  return sort === 'highest-rated' ? 'rating' : sort
}

/** UI pricing filter → backend `pricing` param (both or none selected = no filter). */
export function toApiPricing(selected: string[]): 'free' | 'paid' | undefined {
  const free = selected.includes('Free')
  const paid = selected.some((p) => p !== 'Free')
  if (free === paid) return undefined
  return free ? 'free' : 'paid'
}
