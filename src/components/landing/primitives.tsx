import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Reveal, RisingText } from '@/components/motion/Reveal'

export function Section({
  id,
  tone = 'white',
  children,
  labelledBy,
}: {
  id?: string
  tone?: 'white' | 'mist' | 'ink'
  children: ReactNode
  labelledBy: string
}) {
  const bg = tone === 'mist' ? 'bg-mist' : tone === 'ink' ? 'stage' : 'bg-white'
  return (
    <section id={id} aria-labelledby={labelledBy} className={`${bg} relative scroll-mt-16 overflow-hidden`}>
      {tone === 'ink' && (
        <div
          aria-hidden
          className="grid-lines pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_80%_at_80%_10%,black,transparent)]"
        />
      )}
      <div className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">{children}</div>
    </section>
  )
}

export function SectionHeading({
  id,
  title,
  intro,
  invert = false,
}: {
  id: string
  title: string
  intro?: ReactNode
  invert?: boolean
}) {
  return (
    <Reveal className="max-w-3xl">
      <h2 id={id} className={`type-display ${invert ? 'text-white' : 'text-ink'}`}>
        <RisingText text={title} />
      </h2>
      {intro && <p className={`type-lede mt-5 max-w-2xl ${invert ? 'text-white/70' : 'text-ink-soft'}`}>{intro}</p>}
    </Reveal>
  )
}

const buttonBase =
  'inline-flex items-center justify-center rounded-full px-6 py-3 text-[0.975rem] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2'

export function PrimaryLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className={`${buttonBase} bg-forge text-on-primary shadow-card hover:bg-forge-deep hover:shadow-lift focus-visible:ring-forge`}>
      {children}
    </Link>
  )
}

export function SecondaryLink({ to, children, invert = false }: { to: string; children: ReactNode; invert?: boolean }) {
  return (
    <Link
      to={to}
      className={`${buttonBase} border ${
        invert
          ? 'border-white/25 text-white hover:border-white/60 hover:bg-white/[0.06] focus-visible:ring-white'
          : 'border-line bg-white text-ink hover:border-ink focus-visible:ring-forge'
      }`}
    >
      {children}
    </Link>
  )
}

/** Honest availability marker for features shown on the page. */
export function Availability({ status }: { status: 'available' | 'in-development' }) {
  return status === 'available' ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-live-soft px-2.5 py-0.5 text-xs font-semibold text-live">
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-live" />
      Available now
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-mist px-2.5 py-0.5 text-xs font-semibold text-ink-soft ring-1 ring-line">
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-ink-soft/50" />
      In development
    </span>
  )
}
