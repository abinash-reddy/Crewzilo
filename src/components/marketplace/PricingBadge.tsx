import { Gift, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'

interface PricingBadgeProps {
  pricingModel: 'Free' | 'Pay per use (C402)' | 'Custom pricing'
  /** The actual price, shown instead of the pricing model when known. */
  price?: string
  className?: string
}

export function PricingBadge({ pricingModel, price, className }: PricingBadgeProps) {
  const isFree = pricingModel === 'Free'

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold',
        isFree
          ? 'border-[#BAE6FD] bg-[#F0F9FF] text-[#0369A1]'
          : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
        className
      )}
    >
      {isFree ? (
        <Gift className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <Zap className="h-3.5 w-3.5 shrink-0 fill-[#D97706]/25" />
      )}
      <span>{price ?? pricingModel}</span>
    </span>
  )
}
