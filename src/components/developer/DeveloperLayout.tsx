import type { ReactNode } from 'react'
import { AppFrame } from '@/components/developer/AppShell'
import { useInsideShell } from '@/components/developer/shellContext'

interface DeveloperLayoutProps {
  children: ReactNode
  rightSidebar?: ReactNode
  /** Kept for existing callers; the shell's breadcrumb now names the page. */
  mobileTitle?: string
  mobileSubtitle?: string
}

/**
 * Page content area for signed-in pages. Inside the persistent shell route it
 * renders only the content; used on its own it brings the shell with it.
 */
export function DeveloperLayout({ children, rightSidebar }: DeveloperLayoutProps) {
  const insideShell = useInsideShell()

  const content = (
    <div className="flex w-full min-w-0 flex-col gap-6 xl:flex-row xl:items-start">
      <main className="w-full min-w-0 flex-1 space-y-6">{children}</main>
      {rightSidebar && <aside className="w-full shrink-0 space-y-5 xl:w-72">{rightSidebar}</aside>}
    </div>
  )

  return insideShell ? content : <AppFrame>{content}</AppFrame>
}
