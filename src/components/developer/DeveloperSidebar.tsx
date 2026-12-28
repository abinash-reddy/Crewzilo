import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ChevronsLeft, ChevronsRight, LogOut, Plus, Settings, X } from 'lucide-react'
import { BrandMark } from '@/components/landing/BrandMark'
import { brand } from '@/config/brand'
import { useAuthStore } from '@/features/auth/store/useAuthStore'
import { cn } from '@/lib/utils'
import { getVisibleNavGroups, isNavItemActive } from './appNav'

interface DeveloperSidebarProps {
  collapsed: boolean
  onToggleCollapse: () => void
  mobileOpen: boolean
  onCloseMobile: () => void
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}

function AccountCard({ compact }: { compact: boolean }) {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!user) return null
  const name = user.fullName || user.username

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account menu for ${name}`}
        className={cn(
          'flex w-full items-center gap-2.5 rounded-xl p-2 text-left hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forge',
          compact && 'justify-center'
        )}
      >
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
        ) : (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mint text-xs font-semibold text-forge-deep">
            {initialsOf(name)}
          </span>
        )}
        {!compact && (
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-semibold text-white">{name}</span>
            <span className="block truncate text-xs text-white/50">{user.role}</span>
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="stage-reset absolute bottom-full left-0 z-20 mb-2 w-56 origin-bottom-left rounded-xl border border-line bg-white p-1.5 shadow-soft"
          >
            <p className="truncate px-2.5 py-2 text-xs text-ink-soft">{user.email}</p>
            <Link
              role="menuitem"
              to="/app/settings"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-ink hover:bg-mist"
            >
              <Settings className="h-4 w-4 text-ink-soft" aria-hidden /> Settings
            </Link>
            <button
              role="menuitem"
              type="button"
              onClick={async () => {
                setOpen(false)
                await logout()
                navigate('/auth/signin')
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-ink hover:bg-mist"
            >
              <LogOut className="h-4 w-4 text-ink-soft" aria-hidden /> Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function SidebarInner({
  compact,
  onToggleCollapse,
  onNavigate,
  onClose,
  layoutGroup,
}: {
  compact: boolean
  onToggleCollapse?: () => void
  onNavigate?: () => void
  onClose?: () => void
  layoutGroup: string
}) {
  const { pathname } = useLocation()
  const reduceMotion = useReducedMotion()
  const userRole = useAuthStore((s) => s.user?.role)
  const navGroups = getVisibleNavGroups(userRole)

  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-16 shrink-0 items-center gap-2 px-4', compact ? 'justify-center px-2' : 'justify-between')}>
        <Link
          to="/home"
          aria-label={`${brand.name} home`}
          className="flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forge"
        >
          <BrandMark className="h-8 w-8 shrink-0" />
          {!compact && (
            <span className="truncate font-brand text-[1.08rem] font-extrabold tracking-[-0.03em] text-white">{brand.name}</span>
          )}
        </Link>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <div className="px-3 pb-2">
        <Link
          to="/dev/agents/new"
          onClick={onNavigate}
          title={compact ? 'Create agent' : undefined}
          className={cn(
            'flex h-10 items-center justify-center gap-2 rounded-xl bg-forge text-sm font-semibold text-on-primary shadow-[0_10px_28px_-12px_rgba(242,178,51,0.9)] hover:bg-forge-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
            compact ? 'w-10 mx-auto' : 'w-full'
          )}
        >
          <Plus className="h-4 w-4" aria-hidden />
          {!compact && 'New agent'}
        </Link>
      </div>

      <nav aria-label="App" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {navGroups.map((group) => (
          <div key={group.label} className="mt-4 first:mt-2">
            {compact ? (
              <div className="mx-auto mb-1.5 h-px w-6 bg-white/15" aria-hidden />
            ) : (
              <p className="mb-1 px-3 text-xs font-medium text-white/55">{group.label}</p>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isNavItemActive(item, pathname)
                const Icon = item.icon
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      title={compact ? item.label : undefined}
                      className={cn(
                        'relative flex h-9 items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forge',
                        compact && 'justify-center px-0',
                        active ? 'font-semibold text-white' : 'text-white/75 hover:bg-white/[0.08] hover:text-white'
                      )}
                    >
                      {active && (
                        <>
                          <motion.span
                            layoutId={`${layoutGroup}-active`}
                            transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 40 }}
                            className="absolute inset-0 rounded-lg bg-[var(--primary-soft)]"
                            aria-hidden
                          />
                          <span
                            className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-r-full bg-[var(--primary)]"
                            aria-hidden
                          />
                        </>
                      )}
                      <Icon className={cn(`area-${item.area} relative h-[18px] w-[18px] shrink-0 text-[var(--area-c)]`, !active && 'opacity-80')} aria-hidden />
                      {!compact && <span className="relative truncate">{item.label}</span>}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-white/10 p-3">
        <AccountCard compact={compact} />
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'mt-1 flex h-8 w-full items-center gap-2 rounded-lg px-2 text-xs font-medium text-white/50 hover:bg-white/[0.06] hover:text-white',
              compact && 'justify-center'
            )}
          >
            {compact ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
            {!compact && 'Collapse'}
          </button>
        )}
      </div>
    </div>
  )
}

export function DeveloperSidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }: DeveloperSidebarProps) {
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCloseMobile()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [mobileOpen, onCloseMobile])

  return (
    <>
      <aside
        className={cn(
          'stage sidebar-night fixed inset-y-0 left-0 z-30 hidden border-r border-white/10 transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:block',
          collapsed ? 'w-[72px]' : 'w-64'
        )}
      >
        <SidebarInner compact={collapsed} onToggleCollapse={onToggleCollapse} layoutGroup="desktop" />
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
            <motion.div
              className="absolute inset-0 bg-ink/50 backdrop-blur-[2px]"
              onClick={onCloseMobile}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.2 }}
            />
            <motion.div
              className="stage sidebar-night absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-xl"
              initial={{ x: reduceMotion ? 0 : '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: reduceMotion ? 0 : '-100%' }}
              transition={{ type: 'spring', stiffness: 420, damping: 42 }}
            >
              <SidebarInner compact={false} onNavigate={onCloseMobile} onClose={onCloseMobile} layoutGroup="mobile" />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
