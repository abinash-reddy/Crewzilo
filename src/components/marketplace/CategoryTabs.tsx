import {
  Briefcase,
  Code2,
  Database,
  GraduationCap,
  Layers,
  LayoutGrid,
  Megaphone,
  Search,
} from 'lucide-react'
import {
  CATEGORY_OPTIONS,
  type MarketplaceCategory,
} from '@/data/mockAgents'
import { cn } from '@/lib/utils'

interface CategoryTabsProps {
  activeCategory: MarketplaceCategory | 'Multiple'
  onSelectCategory: (category: MarketplaceCategory) => void
}

function getTabIcon(label: MarketplaceCategory) {
  switch (label) {
    case 'All Categories':
      return LayoutGrid
    case 'Research':
      return Search
    case 'Coding':
      return Code2
    case 'Business':
      return Briefcase
    case 'Finance':
      return Database
    case 'Marketing':
      return Megaphone
    case 'Productivity':
      return Layers
    case 'Education':
      return GraduationCap
  }
}

export function CategoryTabs({
  activeCategory,
  onSelectCategory,
}: CategoryTabsProps) {
  return (
    <div
      className="flex gap-2.5 overflow-x-auto pb-2 pt-1"
      role="tablist"
      aria-label="Agent categories"
    >
      {CATEGORY_OPTIONS.map((cat) => {
        const Icon = getTabIcon(cat.label)
        const isActive = activeCategory === cat.label

        return (
          <button
            key={cat.label}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectCategory(cat.label)}
            className={cn(
              'flex min-w-[92px] shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition-all cursor-pointer',
              isActive
                ? 'border-forge bg-gradient-to-b from-forge to-forge text-on-primary shadow-[0_8px_20px_-6px_rgba(48,67,230,0.5)]'
                : 'border-slate-200/85 bg-white text-slate-700 hover:border-emerald-200 hover:bg-emerald-50/40 hover:text-forge'
            )}
          >
            <Icon
              className={cn(
                'h-4 w-4',
                isActive ? 'text-white' : 'text-forge'
              )}
            />
            <span className="whitespace-nowrap">{cat.tabLabel}</span>
          </button>
        )
      })}
    </div>
  )
}
