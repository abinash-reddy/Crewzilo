import { brand } from '@/config/brand'

/**
 * Logo mark: a "C" on an iron plate, open on one side for the gold dot: the
 * work that comes in. The faint edge keeps the plate visible on dark surfaces.
 */
export function BrandMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label={brand.logo.alt}>
      <rect width="32" height="32" rx="9" fill={brand.colors.primary} />
      <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="8.25" fill="none" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="1.5" />
      <path d="M22.3 10.4a8.5 8.5 0 1 0 0 11.2" fill="none" stroke="#fff" strokeWidth="4.4" strokeLinecap="round" />
      <circle cx="23.4" cy="16" r="2.7" fill={brand.spark} />
    </svg>
  )
}

export function BrandLockup({ invert = false }: { invert?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <BrandMark />
      <span
        className={`font-brand text-[1.2rem] font-extrabold tracking-[-0.03em] ${invert ? 'text-white' : 'text-ink'}`}
      >
        {brand.name}
      </span>
    </span>
  )
}
