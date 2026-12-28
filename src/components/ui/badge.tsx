import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        violet: 'border-transparent bg-mint text-forge-deep',
        teal: 'border-transparent bg-mint text-forge-deep',
        slate: 'border-line bg-mist text-ink-soft',
        emerald: 'border-transparent bg-mint text-forge-deep',
      },
    },
    defaultVariants: {
      variant: 'violet',
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}
