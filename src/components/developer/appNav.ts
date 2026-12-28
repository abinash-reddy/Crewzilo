import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Code2,
  Home,
  LayoutDashboard,
  LibraryBig,
  PieChart,
  Play,
  PlusSquare,
  Settings,
  ShieldCheck,
  Sparkles,
  Route,
  Users,
  UsersRound,
  Wallet,
  Workflow,
  type LucideIcon,
} from 'lucide-react'

/** The colour each area of the app is lit in (see "page colour" in index.css). */
export type AppArea = 'dawn' | 'sky' | 'teal' | 'gold' | 'plum' | 'coral' | 'indigo' | 'lime'

export interface AppNavItem {
  area: AppArea
  label: string
  to: string
  icon: LucideIcon
  demo?: boolean
}

export interface AppNavGroup {
  label: 'App' | 'Developer' | 'Admin'
  items: AppNavItem[]
}

export const APP_NAV: AppNavGroup[] = [
  {
    label: 'App',
    items: [
      { label: 'Home', to: '/app', area: 'dawn', icon: Home },
      { label: 'Find my agents', to: '/app/advisor', area: 'coral', icon: Sparkles },
      { label: 'Run agent', to: '/app/run', area: 'sky', icon: Play },
      { label: 'Ready-made', to: '/app/library', area: 'teal', icon: LibraryBig },
      { label: 'Runs & logs', to: '/app/runs', area: 'indigo', icon: Activity },
      { label: 'Wallet & billing', to: '/app/wallet', area: 'gold', icon: Wallet },
      { label: 'Cardano payments', to: '/app/payments', area: 'plum', icon: ShieldCheck },
      { label: 'Notifications', to: '/app/notifications', area: 'coral', icon: Bell },
      { label: 'Teams & roles', to: '/app/teams', area: 'lime', icon: UsersRound },
      { label: 'Settings', to: '/app/settings', area: 'indigo', icon: Settings },
      { label: 'How it works', to: '/how-it-works', area: 'teal', icon: Route },
    ],
  },
  {
    label: 'Developer',
    items: [
      { label: 'Overview', to: '/dev', area: 'dawn', icon: LayoutDashboard },
      { label: 'My agents', to: '/dev/agents', area: 'sky', icon: Bot },
      { label: 'Agent studio', to: '/dev/agents/new', area: 'plum', icon: PlusSquare },
      { label: 'Agent teams', to: '/dev/workflows', area: 'coral', icon: Workflow },
      { label: 'Analytics', to: '/dev/analytics', area: 'indigo', icon: PieChart, demo: true },
      { label: 'Earnings & payouts', to: '/dev/earnings', area: 'gold', icon: BarChart3, demo: true },
      { label: 'Customers', to: '/dev/customers', area: 'lime', icon: Users, demo: true },
      { label: 'Integrations & tools', to: '/dev/integrations', area: 'teal', icon: Code2 },
    ],
  },
  {
    label: 'Admin',
    items: [
      { label: 'Admin console', to: '/admin', area: 'coral', icon: ShieldCheck },
    ],
  },
]

export function isNavItemActive(item: AppNavItem, pathname: string): boolean {
  if (item.to === '/app' || item.to === '/dev' || item.to === '/admin') {
    return pathname === item.to
  }
  if (item.to === '/dev/agents') {
    return (
      pathname === '/dev/agents' ||
      pathname === '/dev/versions' ||
      (pathname.startsWith('/dev/agents/') && pathname !== '/dev/agents/new')
    )
  }
  return pathname === item.to || pathname.startsWith(`${item.to}/`)
}

export function findActiveNav(pathname: string): { group: AppNavGroup; item: AppNavItem } | null {
  for (const group of APP_NAV) {
    const item = group.items.find((i) => isNavItemActive(i, pathname))
    if (item) return { group, item }
  }
  return null
}

/** Whether the admin area is shown. The API enforces the real permission on every admin call. */
export function isAdminRole(role?: string): boolean {
  const normalized = (role ?? '').toLowerCase()
  return normalized === 'platform_admin' || normalized === 'owner' || normalized === 'admin'
}

export function getVisibleNavGroups(role?: string): AppNavGroup[] {
  const normalized = (role ?? '').toLowerCase()
  const isAdmin = isAdminRole(role)
  // RBAC-1: Viewers only see the App section (never Agent studio, Workflow studio, Earnings, Customers).
  const isDeveloper = isAdmin || normalized === 'developer'
  return APP_NAV.filter((group) => {
    if (group.label === 'App') return true
    if (group.label === 'Developer') return isDeveloper
    if (group.label === 'Admin') return isAdmin
    return false
  })
}
