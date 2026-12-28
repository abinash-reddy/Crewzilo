export interface CategoryStyle {
  gradient: string
  badgeBg: string
  badgeText: string
  badgeBorder: string
  hoverBorder: string
  dot: string
}

const STYLES: Record<string, CategoryStyle> = {
  coding: {
    gradient: 'from-forge to-forge-bright',
    badgeBg: 'bg-mist',
    badgeText: 'text-forge-deep',
    badgeBorder: 'border-forge-line',
    hoverBorder: 'hover:border-forge-bright/60',
    dot: 'bg-forge',
  },
  research: {
    gradient: 'from-[#0D9488] to-[#14B8A6]',
    badgeBg: 'bg-[#F0FDFA]',
    badgeText: 'text-[#0F766E]',
    badgeBorder: 'border-[#99F6E4]',
    hoverBorder: 'hover:border-[#14B8A6]/60',
    dot: 'bg-[#0D9488]',
  },
  business: {
    gradient: 'from-[#7C3AED] to-[#A78BFA]',
    badgeBg: 'bg-[#F5F3FF]',
    badgeText: 'text-[#6D28D9]',
    badgeBorder: 'border-[#DDD6FE]',
    hoverBorder: 'hover:border-[#8B5CF6]/60',
    dot: 'bg-[#7C3AED]',
  },
  finance: {
    gradient: 'from-[#D97706] to-[#F59E0B]',
    badgeBg: 'bg-[#FFFBEB]',
    badgeText: 'text-[#B45309]',
    badgeBorder: 'border-[#FDE68A]',
    hoverBorder: 'hover:border-[#F59E0B]/60',
    dot: 'bg-[#D97706]',
  },
  marketing: {
    gradient: 'from-[#E11D48] to-[#FB7185]',
    badgeBg: 'bg-[#FFF1F2]',
    badgeText: 'text-[#BE123C]',
    badgeBorder: 'border-[#FECDD3]',
    hoverBorder: 'hover:border-[#F43F5E]/60',
    dot: 'bg-[#E11D48]',
  },
  productivity: {
    gradient: 'from-[#0284C7] to-[#38BDF8]',
    badgeBg: 'bg-[#F0F9FF]',
    badgeText: 'text-[#0369A1]',
    badgeBorder: 'border-[#BAE6FD]',
    hoverBorder: 'hover:border-[#0EA5E9]/60',
    dot: 'bg-[#0284C7]',
  },
  education: {
    gradient: 'from-[#059669] to-[#34D399]',
    badgeBg: 'bg-[#ECFDF5]',
    badgeText: 'text-[#047857]',
    badgeBorder: 'border-[#A7F3D0]',
    hoverBorder: 'hover:border-[#10B981]/60',
    dot: 'bg-[#059669]',
  },
  data: {
    gradient: 'from-[#0891B2] to-[#22D3EE]',
    badgeBg: 'bg-[#ECFEFF]',
    badgeText: 'text-[#0E7490]',
    badgeBorder: 'border-[#A5F3FC]',
    hoverBorder: 'hover:border-[#06B6D4]/60',
    dot: 'bg-[#0891B2]',
  },
  security: {
    gradient: 'from-forge-deep to-[#6366F1]',
    badgeBg: 'bg-[#EEF2FF]',
    badgeText: 'text-[#7C2D12]',
    badgeBorder: 'border-[#C7D2FE]',
    hoverBorder: 'hover:border-[#6366F1]/60',
    dot: 'bg-forge-deep',
  },
}

const FALLBACK: CategoryStyle = STYLES.coding

export function getCategoryStyle(category: string | undefined | null): CategoryStyle {
  if (!category) return FALLBACK
  const key = category.trim().toLowerCase()
  for (const [k, style] of Object.entries(STYLES)) {
    if (key.includes(k)) return style
  }
  return FALLBACK
}
