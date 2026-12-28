import { Link } from 'react-router-dom'
import { useAuthStore } from '@/features/auth/store/useAuthStore'
import { brand } from '@/config/brand'
import { ArtImage } from '@/components/illustrations/ArtImage'
import { BrandLockup } from './BrandMark'
import { SecondaryLink } from './primitives'

// Read once when the module loads; the page is never open across a new year long enough to matter.
const CURRENT_YEAR = new Date().getFullYear()

export function FinalCta() {
  const user = useAuthStore((s) => s.user)
  return (
    <section aria-labelledby="cta-title" className="bg-white">
      <div className="mx-auto max-w-7xl px-5 pb-24 pt-4 sm:px-8">
        <div className="stage relative overflow-hidden rounded-[32px] px-7 py-14 sm:px-14 sm:py-20">
          <div aria-hidden className="grid-lines pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_60%_90%_at_85%_20%,black,transparent)]" />
          <div aria-hidden className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full bg-gold/25 blur-[90px]" />
          <ArtImage name="team" className="pointer-events-none absolute -bottom-6 right-2 hidden w-[44%] max-w-[520px] lg:block" />
          <h2
            id="cta-title"
            className="type-display relative max-w-3xl text-white lg:max-w-[11ch]"
          >
            Put your first agent to work this week.
          </h2>
          <p className="relative mt-4 max-w-md text-[1.075rem] leading-relaxed text-white/75">
            Create an account, pick an agent from the marketplace and run it in the playground.
          </p>
          <div className="relative mt-9 flex flex-wrap gap-3">
            <Link
              to={user ? '/app/run' : '/auth/signup'}
              className="btn-gold px-6 py-3 text-[0.975rem]"
            >
              {user ? 'Open the playground' : 'Create your account'}
            </Link>
            <SecondaryLink to="/marketplace" invert>
              Explore agents
            </SecondaryLink>
          </div>
        </div>
      </div>
    </section>
  )
}

const FOOTER_COLUMNS: { title: string; links: { label: string; to: string }[] }[] = [
  {
    title: 'Product',
    links: [
      { label: 'Agents', to: '/marketplace' },
      { label: 'How it works', to: '/how-it-works' },
      { label: 'Our work', to: '/home#work' },
      { label: 'Pricing', to: '/home#pricing' },
    ],
  },
  {
    title: 'Developers',
    links: [
      { label: 'Developer portal', to: '/developers' },
      { label: 'Documentation', to: '/docs' },
      { label: 'Agent builder', to: '/dev/agents/new' },
      { label: 'Developer agreement', to: '/legal/developer-agreement' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About', to: '/about' },
      { label: 'Terms', to: '/legal/terms' },
      { label: 'Privacy', to: '/legal/privacy' },
      { label: 'Refunds', to: '/legal/refunds' },
      { label: 'Acceptable use', to: '/legal/acceptable-use' },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,2fr)]">
        <div className="max-w-sm">
          <BrandLockup />
          <p className="mt-4 text-[0.95rem] leading-relaxed text-ink-soft">{brand.description}</p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <h2 className="text-sm font-semibold text-ink">{col.title}</h2>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.to.startsWith('/home#') ? (
                      <a href={l.to} className="text-[0.95rem] text-ink-soft hover:text-ink">
                        {l.label}
                      </a>
                    ) : (
                      <Link to={l.to} className="text-[0.95rem] text-ink-soft hover:text-ink">
                        {l.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-7xl px-5 py-6 text-[13px] text-ink-soft sm:px-8">
          © {CURRENT_YEAR} {brand.name}
        </p>
      </div>
    </footer>
  )
}

