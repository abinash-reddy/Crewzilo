import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import { RisingText } from '@/components/motion/Reveal'
import { MarketplaceSearch } from '@/components/marketplace/MarketplaceSearch'

interface MarketplaceHeroProps {
  searchQuery: string
  onSearchChange: (value: string) => void
  onSearchSubmit: () => void
}

/** Decorative line-up; the listing below holds the real agents. */
const LINE_UP = [
  { name: 'PostCraft', className: 'h-44 w-44 xl:h-52 xl:w-52' },
  { name: 'ReplyDesk', className: '-ml-10 h-60 w-60 xl:h-72 xl:w-72' },
  { name: 'InvoiceCheck', className: '-ml-10 h-44 w-44 xl:h-52 xl:w-52' },
]

export function MarketplaceHero({ searchQuery, onSearchChange, onSearchSubmit }: MarketplaceHeroProps) {
  return (
    <section className="relative isolate overflow-hidden bg-[linear-gradient(115deg,#1b1650_0%,#4a1f73_48%,#a8326a_80%,#e2653f_100%)]">
      <div
        aria-hidden
        className="grid-lines pointer-events-none absolute inset-0 -z-10 opacity-60 [mask-image:linear-gradient(90deg,transparent_30%,black)]"
      />
      <div className="mx-auto flex max-w-7xl items-end gap-6 px-4 sm:px-6 lg:px-8">
        <div className="min-w-0 flex-1 py-12 sm:py-16">
          <h1
            className="max-w-3xl font-brand text-[2.5rem] font-extrabold leading-[1.02] tracking-[-0.03em] text-white sm:text-[3.4rem]"
          >
            <RisingText text="Find an agent for the job" />
          </h1>
          <p className="mt-4 max-w-xl text-[1.075rem] leading-relaxed text-white/85">
            Each agent does one kind of work. Free ones run straight away; the others show their price for every run.
          </p>
          <div className="mt-8 max-w-2xl">
            <MarketplaceSearch value={searchQuery} onChange={onSearchChange} onSubmit={onSearchSubmit} />
          </div>
          <Link
            to="/app/advisor"
            className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/30 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10"
          >
            <Sparkles className="h-4 w-4 text-amber-300" />
            Not sure? Describe your business
          </Link>
        </div>
        <div aria-hidden className="hidden shrink-0 items-end pb-4 lg:flex">
          {LINE_UP.map((a) => (
            <AgentPortrait key={a.name} agent={a} bare className={a.className} />
          ))}
        </div>
      </div>
    </section>
  )
}
