import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { AppShell } from '@/components/developer/AppShell'
import { BrandMark } from '@/components/landing/BrandMark'
import { ProtectedRoute } from '@/features/auth/components/ProtectedRoute'
import { PaymentFlowDrawer } from '@/features/payments/components/PaymentFlowDrawer'
import { useAuthStore } from '@/features/auth/store/useAuthStore'

// Route-level code splitting (Spec Section 17)
const StartPage = lazy(() => import('@/features/start/StartPage').then((m) => ({ default: m.StartPage })))
const LandingPage = lazy(() => import('@/pages/LandingPage').then((m) => ({ default: m.LandingPage })))
const MarketplacePage = lazy(() =>
  import('@/pages/marketplace/MarketplacePage').then((m) => ({ default: m.MarketplacePage }))
)
const AgentDetailsPage = lazy(() =>
  import('@/pages/agents/AgentDetailsPage').then((m) => ({ default: m.AgentDetailsPage }))
)
const PublisherProfilePage = lazy(() =>
  import('@/pages/PublisherProfilePage').then((m) => ({ default: m.PublisherProfilePage }))
)
const HowItWorksPage = lazy(() =>
  import('@/pages/HowItWorksPage').then((m) => ({ default: m.HowItWorksPage }))
)
const HomePage = lazy(() => import('@/pages/HomePage').then((m) => ({ default: m.HomePage })))
const AdminPage = lazy(() => import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage })))
const LegalMarkdownPage = lazy(() =>
  import('@/pages/LegalPage').then((m) => ({ default: m.LegalMarkdownPage }))
)

const OverviewPage = lazy(() =>
  import('@/features/overview/OverviewPage').then((m) => ({ default: m.OverviewPage }))
)
const MyAgentsPage = lazy(() =>
  import('@/features/agents/MyAgentsPage').then((m) => ({ default: m.MyAgentsPage }))
)
const AgentBuilderPage = lazy(() =>
  import('@/features/agent-builder/AgentBuilderPage').then((m) => ({ default: m.AgentBuilderPage }))
)
const AgentVersionsPage = lazy(() =>
  import('@/features/version-management/AgentVersionsPage').then((m) => ({
    default: m.AgentVersionsPage,
  }))
)
const AgentPlaygroundPage = lazy(() =>
  import('@/features/playground/AgentPlaygroundPage').then((m) => ({
    default: m.AgentPlaygroundPage,
  }))
)
const WorkflowStudioPage = lazy(() =>
  import('@/features/workflows/WorkflowStudioPage').then((m) => ({
    default: m.WorkflowStudioPage,
  }))
)
const RevenueDashboardPage = lazy(() =>
  import('@/features/revenue/RevenueDashboardPage').then((m) => ({
    default: m.RevenueDashboardPage,
  }))
)
const AnalyticsPage = lazy(() =>
  import('@/features/analytics/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
)
const AdvisorPage = lazy(() => import('@/features/advisor/AdvisorPage').then((m) => ({ default: m.AdvisorPage })))
const LibraryPage = lazy(() =>
  import('@/features/library/LibraryPage').then((m) => ({ default: m.LibraryPage }))
)
const WalletPage = lazy(() =>
  import('@/features/wallet/WalletPage').then((m) => ({ default: m.WalletPage }))
)
const C402ProtocolPortalPage = lazy(() =>
  import('@/features/payments/C402ProtocolPortalPage').then((m) => ({
    default: m.C402ProtocolPortalPage,
  }))
)
const IntegrationsPage = lazy(() =>
  import('@/features/integrations/IntegrationsPage').then((m) => ({
    default: m.IntegrationsPage,
  }))
)
const ResourcesPage = lazy(() =>
  import('@/features/resources/ResourcesPage').then((m) => ({ default: m.ResourcesPage }))
)
const ExecutionMonitoringPage = lazy(() =>
  import('@/features/monitoring/ExecutionMonitoringPage').then((m) => ({
    default: m.ExecutionMonitoringPage,
  }))
)
const UserManagementPage = lazy(() =>
  import('@/features/users/UserManagementPage').then((m) => ({ default: m.UserManagementPage }))
)
const NotificationsPage = lazy(() =>
  import('@/features/notifications/NotificationsPage').then((m) => ({
    default: m.NotificationsPage,
  }))
)
const TeamManagementPage = lazy(() =>
  import('@/features/team/TeamManagementPage').then((m) => ({ default: m.TeamManagementPage }))
)
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage }))
)

const LoginPage = lazy(() =>
  import('@/features/auth/pages/AuthPages').then((m) => ({ default: m.LoginPage }))
)
const RegisterPage = lazy(() =>
  import('@/features/auth/pages/AuthPages').then((m) => ({ default: m.RegisterPage }))
)
const ForgotPasswordPage = lazy(() =>
  import('@/features/auth/pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage }))
)
const ResetPasswordPage = lazy(() =>
  import('@/features/auth/pages/AuthPages').then((m) => ({ default: m.ResetPasswordPage }))
)
const VerifyEmailPage = lazy(() =>
  import('@/features/auth/pages/AuthPages').then((m) => ({ default: m.VerifyEmailPage }))
)
const DevelopersPage = lazy(() =>
  import('@/pages/SubPages').then((m) => ({ default: m.DevelopersPage }))
)
const NotFoundPage = lazy(() =>
  import('@/pages/SubPages').then((m) => ({ default: m.NotFoundPage }))
)
const AboutPage = lazy(() => import('@/pages/SubPages').then((m) => ({ default: m.AboutPage })))
const DocumentationPage = lazy(() =>
  import('@/pages/SubPages').then((m) => ({ default: m.DocumentationPage }))
)
const PricingPage = lazy(() =>
  import('@/pages/SubPages').then((m) => ({ default: m.PricingPage }))
)

function RouteFallback() {
  return (
    <div role="status" aria-label="Loading page" className="flex min-h-[60vh] items-center justify-center">
      <BrandMark className="h-10 w-10 animate-pulse" />
    </div>
  )
}

function ScrollManager() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.replace('#', ''))
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' })
        return
      }
    }
    window.scrollTo({ top: 0 })
  }, [pathname, hash])

  return null
}

/** Redirect that keeps the query string (verification and reset links carry tokens). */
function RedirectKeepingQuery({ target }: { target: string }) {
  const { search } = useLocation()
  return <Navigate to={`${target}${search}`} replace />
}

/** Old links named the agent in the query string; current routes name it in the path. */
function RedirectWithAgent({ base, param, fallback }: { base: string; param: string; fallback: string }) {
  const [params] = useSearchParams()
  const id = params.get(param)
  return <Navigate to={id ? `${base}/${encodeURIComponent(id)}` : fallback} replace />
}

function LegacyAgentRedirect() {
  const { id } = useParams()
  return <Navigate to={`/agents/${id ?? ''}`} replace />
}

/** Addresses from before the /app, /dev and /admin areas existed. */
const LEGACY_REDIRECTS: [from: string, to: string][] = [
  ['/app/developer', '/dev'],
  ['/app/developer/agents', '/dev/agents'],
  ['/app/developer/workflows', '/dev/workflows'],
  ['/app/developer/earnings', '/dev/earnings'],
  ['/app/developer/analytics', '/dev/analytics'],
  ['/app/developer/wallet', '/app/wallet'],
  ['/app/developer/integrations', '/dev/integrations'],
  ['/app/developer/api', '/dev/integrations'],
  ['/app/developer/resources/*', '/dev/resources'],
  ['/app/developer/deployments', '/dev/agents'],
  ['/app/developer/security', '/app/settings'],
  ['/app/developer/transactions', '/app/wallet'],
  ['/app/developer/payment-gateway', '/app/wallet'],
  ['/app/developer/monetization', '/app/wallet'],
  ['/app/developer/monitoring', '/app/runs'],
  ['/app/developer/users', '/dev/customers'],
  ['/app/developer/notifications', '/app/notifications'],
  ['/app/developer/team', '/app/teams'],
  ['/app/developer/settings', '/app/settings'],
  ['/privacy', '/legal/privacy'],
  ['/terms', '/legal/terms'],
]

const LEGACY_AUTH_REDIRECTS: [from: string, to: string][] = [
  ['/signin', '/auth/signin'],
  ['/get-started', '/auth/signup'],
  ['/forgot-password', '/auth/forgot-password'],
  ['/reset-password', '/auth/reset-password'],
  ['/verify-email', '/auth/verify-email'],
  ['/app/developer/versions', '/dev/versions'],
]

export function App() {
  const bootstrapSession = useAuthStore((s) => s.bootstrapSession)

  useEffect(() => {
    void bootstrapSession()
  }, [bootstrapSession])

  return (
    <BrowserRouter>
      <ScrollManager />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Public */}
          <Route path="/" element={<StartPage />} />
          <Route path="/home" element={<LandingPage />} />
          <Route path="/marketplace" element={<MarketplacePage />} />
          <Route path="/agents/:id" element={<AgentDetailsPage />} />
          <Route path="/publishers/:handle" element={<PublisherProfilePage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/developers" element={<DevelopersPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/docs/*" element={<DocumentationPage />} />
          <Route path="/about" element={<AboutPage />} />

          {/* Auth */}
          <Route path="/auth/signin" element={<LoginPage />} />
          <Route path="/auth/signup" element={<RegisterPage />} />
          <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/auth/reset-password" element={<ResetPasswordPage />} />
          <Route path="/auth/verify-email" element={<VerifyEmailPage />} />

          {/* Legal */}
          <Route path="/legal/terms" element={<LegalMarkdownPage type="terms" />} />
          <Route path="/legal/privacy" element={<LegalMarkdownPage type="privacy" />} />
          <Route path="/legal/refunds" element={<LegalMarkdownPage type="refunds" />} />
          <Route path="/legal/developer-agreement" element={<LegalMarkdownPage type="developer-agreement" />} />
          <Route path="/legal/acceptable-use" element={<LegalMarkdownPage type="acceptable-use" />} />

          {/* Signed-in areas share one shell */}
          <Route
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route path="/app" element={<HomePage />} />
            <Route path="/app/run" element={<AgentPlaygroundPage />} />
            <Route path="/app/run/:agentId" element={<AgentPlaygroundPage />} />
            <Route path="/app/advisor" element={<AdvisorPage />} />
            <Route path="/app/library" element={<LibraryPage />} />
            <Route path="/app/runs" element={<ExecutionMonitoringPage />} />
            <Route path="/app/runs/:id" element={<ExecutionMonitoringPage />} />
            <Route path="/app/wallet" element={<WalletPage />} />
            <Route path="/app/payments" element={<C402ProtocolPortalPage />} />
            <Route path="/app/notifications" element={<NotificationsPage />} />
            <Route path="/app/teams" element={<TeamManagementPage />} />
            <Route path="/app/settings" element={<SettingsPage />} />

            <Route path="/dev" element={<OverviewPage />} />
            <Route path="/dev/agents" element={<MyAgentsPage />} />
            <Route path="/dev/agents/:id" element={<AgentBuilderPage />} />
            <Route path="/dev/agents/:id/versions" element={<AgentVersionsPage />} />
            <Route path="/dev/versions" element={<AgentVersionsPage />} />
            <Route path="/dev/workflows" element={<WorkflowStudioPage />} />
            <Route path="/dev/workflows/:id" element={<WorkflowStudioPage />} />
            <Route path="/dev/analytics" element={<AnalyticsPage />} />
            <Route path="/dev/earnings" element={<RevenueDashboardPage />} />
            <Route path="/dev/customers" element={<UserManagementPage />} />
            <Route path="/dev/integrations" element={<IntegrationsPage />} />
            <Route path="/dev/resources/*" element={<ResourcesPage />} />

            <Route path="/admin" element={<AdminPage />} />
          </Route>

          {/* Old addresses */}
          {LEGACY_AUTH_REDIRECTS.map(([from, to]) => (
            <Route key={from} path={from} element={<RedirectKeepingQuery target={to} />} />
          ))}
          {LEGACY_REDIRECTS.map(([from, to]) => (
            <Route key={from} path={from} element={<Navigate to={to} replace />} />
          ))}
          <Route
            path="/app/developer/create"
            element={<RedirectWithAgent base="/dev/agents" param="edit" fallback="/dev/agents/new" />}
          />
          <Route
            path="/app/developer/playground"
            element={<RedirectWithAgent base="/app/run" param="agent" fallback="/app/run" />}
          />
          <Route path="/agents/legacy/:id" element={<LegacyAgentRedirect />} />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      <PaymentFlowDrawer />
    </BrowserRouter>
  )
}

export default App
