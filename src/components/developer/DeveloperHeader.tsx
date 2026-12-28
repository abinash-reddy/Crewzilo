import { Link, useLocation } from 'react-router-dom'
import { Bell, Coins, Menu, Store } from 'lucide-react'
import { BrandMark } from '@/components/landing/BrandMark'
import { useNotifications } from '@/features/notifications/api/notificationsApi'
import { SystemStatusMenu } from '@/features/system/SystemStatusMenu'
import { usePaymentFlowStore } from '@/features/payments/store/usePaymentFlowStore'
import { findActiveNav } from './appNav'

interface DeveloperHeaderProps {
  onOpenMobileMenu: () => void
}

/** Top bar of the app shell: where you are, and the way out to the marketplace. */
export function DeveloperHeader({ onOpenMobileMenu }: DeveloperHeaderProps) {
  const { pathname } = useLocation()
  const active = findActiveNav(pathname)
  const unread = useNotifications().data?.unreadCount ?? 0
  const showPayment = usePaymentFlowStore((s) => s.show)

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-white/80 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onOpenMobileMenu}
        aria-label="Open navigation"
        className="-ml-1 flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-mist lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>
      <Link to="/dev" aria-label="Overview" className="lg:hidden">
        <BrandMark className="h-7 w-7" />
      </Link>

      <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
        {active && (
          <ol className="flex min-w-0 items-center gap-2 text-sm">
            <li className="hidden text-ink-soft sm:block">{active.group.label}</li>
            <li aria-hidden className="hidden text-line sm:block">/</li>
            <li className="truncate font-semibold text-ink" aria-current="page">
              {active.item.label}
            </li>
            {active.item.demo && (
              <li>
                <span
                  className="rounded-full bg-wait-soft px-2 py-0.5 text-xs font-medium text-wait"
                  title="This page shows example data, not your account's data."
                >
                  Demo data
                </span>
              </li>
            )}
          </ol>
        )}
      </nav>

      <SystemStatusMenu />
      <button
        type="button"
        onClick={() => showPayment()}
        aria-label="Payment flow"
        title="How a paid run settles on Cardano"
        className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-line bg-white px-2.5 text-sm font-medium text-ink hover:border-ink sm:px-3"
      >
        <Coins className="h-4 w-4 text-gold-deep" aria-hidden />
        <span className="hidden xl:inline">Payment flow</span>
      </button>
      <Link
        to="/marketplace"
        className="hidden h-9 shrink-0 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-medium text-ink transition-colors hover:border-ink sm:inline-flex"
      >
        <Store className="h-4 w-4" aria-hidden />
        <span className="hidden xl:inline">Marketplace</span>
      </Link>
      <Link
        to="/app/notifications"
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-ink hover:border-ink"
      >
        <Bell className="h-4 w-4" aria-hidden />
        {unread > 0 && (
          <span aria-hidden className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-xs font-bold tabular-nums text-ink">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </Link>
    </header>
  )
}
