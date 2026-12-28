import type { ReactNode } from 'react'
import { ArtImage } from '@/components/illustrations/ArtImage'
import type { ArtName } from '@/components/illustrations/art'
import { RisingText } from '@/components/motion/Reveal'
import { cn } from '@/lib/utils'

/**
 * Banner at the top of every signed-in page: what the page is for, its main
 * actions, and one of the agents at work. `badge` states where the data comes
 * from (live, demo, test network).
 */
export function PageHero({
  title,
  description,
  art,
  badge,
  above,
  children,
  className,
}: {
  title: ReactNode
  description?: ReactNode
  art: ArtName
  badge?: ReactNode
  /** Small link above the title, such as "back to my agents". */
  above?: ReactNode
  /** Actions. */
  children?: ReactNode
  className?: string
}) {
  const landscape = art === 'chain' || art === 'team' || art === 'workflow'
  return (
    <header className={cn('stage hero-panel relative isolate overflow-hidden rounded-3xl shadow-soft', className)}>
      <div
        aria-hidden
        className="grid-lines pointer-events-none absolute inset-0 -z-10 opacity-60 [mask-image:linear-gradient(90deg,transparent_35%,black)]"
      />
      <div className="flex min-h-[196px] items-center gap-6 px-6 py-7 sm:px-8 lg:min-h-[216px]">
        <div className="min-w-0 flex-1">
          {above && <div className="mb-2 text-sm">{above}</div>}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="font-brand text-[1.75rem] font-extrabold leading-[1.08] text-white sm:text-[2.15rem]">{typeof title === 'string' ? <RisingText text={title} /> : title}</h1>
            {badge && (
              <span className="rounded-full border border-white/20 bg-black/30 px-2.5 py-1 text-xs font-medium text-white">{badge}</span>
            )}
          </div>
          {description && <p className="mt-2 max-w-xl text-[0.95rem] leading-relaxed text-white/85">{description}</p>}
          {children && <div className="mt-5 flex flex-wrap items-center gap-2.5">{children}</div>}
        </div>
        <ArtImage
          name={art}
          eager
          className={cn(
            'pointer-events-none -my-7 hidden w-auto shrink-0 select-none object-contain sm:block',
            landscape ? 'h-[180px] md:h-[210px]' : 'h-[196px] md:h-[220px]'
          )}
        />
      </div>
    </header>
  )
}
