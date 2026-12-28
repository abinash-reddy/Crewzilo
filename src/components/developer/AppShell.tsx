import { useCallback, useState, type ReactNode } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { DeveloperHeader } from '@/components/developer/DeveloperHeader'
import { DeveloperSidebar } from '@/components/developer/DeveloperSidebar'
import { findActiveNav } from '@/components/developer/appNav'
import { ShellContext } from '@/components/developer/shellContext'
import { cn } from '@/lib/utils'

const COLLAPSE_KEY = 'af.sidebar.collapsed'

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSE_KEY) === '1'
  } catch {
    return false
  }
}

/** Sidebar, top bar and content area shared by every signed-in page. */
export function AppFrame({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { pathname } = useLocation()
  const [lastPath, setLastPath] = useState(pathname)

  // Close the mobile drawer when the route changes.
  if (lastPath !== pathname) {
    setLastPath(pathname)
    setMobileOpen(false)
  }

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0')
      } catch {
        /* storage unavailable: the preference just isn't remembered */
      }
      return next
    })
  }, [])
  const closeMobile = useCallback(() => setMobileOpen(false), [])

  return (
    <div className={cn('app-canvas min-h-screen font-body text-ink', `area-${findActiveNav(pathname)?.item.area ?? 'dawn'}`)}>
      <a
        href="#app-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-forge focus:shadow-soft"
      >
        Skip to content
      </a>
      <DeveloperSidebar
        collapsed={collapsed}
        onToggleCollapse={toggleCollapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={closeMobile}
      />
      <div className={cn('flex min-h-screen min-w-0 flex-col transition-[padding] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]', collapsed ? 'lg:pl-[72px]' : 'lg:pl-64')}>
        <DeveloperHeader onOpenMobileMenu={() => setMobileOpen(true)} />
        <div id="app-main" key={pathname} className="mx-auto w-full max-w-[1400px] flex-1 animate-page-in px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </div>
    </div>
  )
}

/** Layout route: keeps the shell mounted while pages change underneath it. */
export function AppShell() {
  return (
    <ShellContext.Provider value={true}>
      <AppFrame>
        <Outlet />
      </AppFrame>
    </ShellContext.Provider>
  )
}
