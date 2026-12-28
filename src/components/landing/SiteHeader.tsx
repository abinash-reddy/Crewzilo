import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store/useAuthStore'
import { BrandLockup } from './BrandMark'

interface NavItem {
  label: string
  /** In-page anchor on the landing page, or a route. */
  href: string
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Agents', href: '/marketplace' },
  { label: 'Our work', href: '/home#work' },
  { label: 'How it works', href: '/how-it-works' },
  { label: 'Pricing', href: '/home#pricing' },
  { label: 'Developers', href: '/developers' },
  { label: 'Docs', href: '/docs' },
]

function NavLink({ item, onNavigate, className }: { item: NavItem; onNavigate?: () => void; className: string }) {
  // Anchors on the current page scroll natively; routes go through the router.
  if (item.href.startsWith('/home#')) {
    return (
      <a href={item.href} onClick={onNavigate} className={className}>
        {item.label}
      </a>
    )
  }
  return (
    <Link to={item.href} onClick={onNavigate} className={className}>
      {item.label}
    </Link>
  )
}

/**
 * Public site header. `tone="stage"` is for pages that open on a dark stage:
 * the bar sits transparent over it, then turns solid once scrolled.
 * No blur behind it: that is redrawn on every scrolled frame.
 */
export function SiteHeader({ tone = 'light' }: { tone?: 'light' | 'stage' }) {
  const user = useAuthStore((s) => s.user)
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const dark = tone === 'stage'

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close the mobile menu on route change and on Escape.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  const [lastPath, setLastPath] = useState(location.pathname)
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname)
    setOpen(false)
  }

  const linkClass = `rounded-lg px-3 py-2 text-[0.95rem] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forge ${
    dark ? 'text-white/70 hover:text-white' : 'text-ink-soft hover:text-ink'
  }`
  const cta = dark
    ? 'btn-gold px-5 py-2.5 text-[0.95rem]'
    : 'rounded-full bg-forge px-5 py-2.5 text-center text-[0.95rem] font-semibold text-on-primary hover:bg-forge-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forge focus-visible:ring-offset-2'

  const bar = dark
    ? `stage-scope text-white ${scrolled || open ? 'border-white/10 bg-stage/95' : 'border-transparent bg-transparent'}`
    : `bg-white/95 ${scrolled ? 'border-line' : 'border-transparent'}`

  return (
    <header className={`sticky top-0 z-50 border-b transition-[background-color,border-color] duration-300 ${bar}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
        <Link to="/home" aria-label="Home" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forge">
          <BrandLockup invert={dark} />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-0.5 lg:flex">
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.label} item={item} className={linkClass} />
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {user ? (
            <Link to="/app" className={cta}>
              Open dashboard
            </Link>
          ) : (
            <>
              <Link to="/auth/signin" className={linkClass}>
                Log in
              </Link>
              <Link to="/auth/signup" className={cta}>
                Get started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className={`flex h-10 w-10 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forge lg:hidden ${
            dark ? 'text-white' : 'text-ink'
          }`}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div
          id="mobile-menu"
          className={`animate-page-in border-t px-5 pb-6 pt-2 lg:hidden ${dark ? 'border-white/10' : 'border-line bg-white'}`}
        >
          <nav aria-label="Mobile" className="flex flex-col">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.label}
                item={item}
                onNavigate={() => setOpen(false)}
                className={`border-b py-3.5 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forge ${
                  dark ? 'border-white/10 text-white' : 'border-line text-ink'
                }`}
              />
            ))}
          </nav>
          <div className="mt-5 flex flex-col gap-3">
            {user ? (
              <Link to="/app" className={`${cta} !py-3`}>
                Open dashboard
              </Link>
            ) : (
              <>
                <Link to="/auth/signup" className={`${cta} !py-3`}>
                  Get started
                </Link>
                <Link
                  to="/auth/signin"
                  className={`rounded-full border px-5 py-3 text-center font-semibold ${dark ? 'border-white/20 text-white' : 'border-line text-ink'}`}
                >
                  Log in
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
