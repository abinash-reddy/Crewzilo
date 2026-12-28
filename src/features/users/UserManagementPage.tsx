import { PageHero } from '@/components/ui/PageHero'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { usePermission } from '@/features/auth/usePermission'
import { useAuthStore } from '@/features/auth/store/useAuthStore'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Download,
  Shield,
  Upload,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react'
import { DeveloperLayout } from '@/components/developer/DeveloperLayout'
import { Button } from '@/components/ui/button'
import { SubscriptionsPanel } from '@/features/monetization/components/SubscriptionsPanel'
import { CustomerSegmentsAndActivity } from '@/features/users/components/CustomerSegmentsAndActivity'
import { CustomersCRMPanel } from '@/features/users/components/CustomersCRMPanel'
import { ImportUsersModal } from '@/features/users/components/ImportUsersModal'
import { InviteUserModal } from '@/features/users/components/InviteUserModal'
import { UserEngagementPanel } from '@/features/users/components/UserEngagementPanel'
import { UserGrowthChart } from '@/features/users/components/UserGrowthChart'
import { UserManagementTabs } from '@/features/users/components/UserManagementTabs'
import { UserReportsPanel } from '@/features/users/components/UserReportsPanel'
import { UserRolesPanel } from '@/features/users/components/UserRolesPanel'
import { UsersByTypeDonut } from '@/features/users/components/UsersByTypeDonut'
import { UserSettingsPanel } from '@/features/users/components/UserSettingsPanel'
import { UsersTablePanel } from '@/features/users/components/UsersTablePanel'
import { UserStats } from '@/features/users/components/UserStats'
import { useUserManagementStore } from '@/features/users/store/useUserManagementStore'
import type {
  CustomerPlanType,
  UserManagementTabId,
} from '@/features/users/types/userManagementTypes'

export function UserManagementPage() {
  const users = useUserManagementStore((s) => s.users)
  const isSignedIn = useAuthStore((s) => s.accessToken !== null)
  const canListUsers = usePermission('team:manage')
  const navigate = useNavigate()

  const [activeTab, setActiveTab] = useState<UserManagementTabId>('overview')
  const [segmentFilter, setSegmentFilter] = useState<'All' | CustomerPlanType>(
    'All'
  )
  const [inviteOpen, setInviteOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [feedback, setFeedbackState] = useState<{ message: string; ok: boolean } | null>(null)
  const setFeedback = (message: string | null, ok = true) =>
    setFeedbackState(message === null ? null : { message, ok })
  const mode = useUserManagementStore((s) => s.mode)
  const syncing = useUserManagementStore((s) => s.syncing)
  const liveNotice = useUserManagementStore((s) => s.liveNotice)
  const liveTotal = useUserManagementStore((s) => s.liveTotal)
  const loadLiveUsers = useUserManagementStore((s) => s.loadLiveUsers)
  const switchToDemoUsers = useUserManagementStore((s) => s.switchToDemoUsers)
  const isBootstrapping = useAuthStore((s) => s.isBootstrapping)
  const isLive = mode === 'live'

  // Signed in -> live directory; signed out -> demo data.
  useEffect(() => {
    if (isBootstrapping) return
    if (isSignedIn && canListUsers) void loadLiveUsers()
    else switchToDemoUsers()
  }, [isSignedIn, canListUsers, isBootstrapping, loadLiveUsers, switchToDemoUsers])

  useEffect(() => {
    if (!feedback) return
    const timer = window.setTimeout(() => setFeedbackState(null), feedback.ok ? 4000 : 7000)
    return () => window.clearTimeout(timer)
  }, [feedback])

  const handleExportUsers = () => {
    const header = `ID,Name,Email${isLive ? '' : ' (Demo)'},Account Type,Role,Status,Joined\n`
    const body = users
      .map(
        (u) =>
          `"${u.id}","${u.name}","${u.email}","${u.accountType}","${u.role}","${u.status}","${u.joinedDate}"`
      )
      .join('\n')
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = isLive ? 'agentforge-users.csv' : 'agentforge-demo-users.csv'
    a.click()
    URL.revokeObjectURL(url)
    setFeedback(isLive ? `Exported ${users.length} users to CSV.` : 'Exported demonstration users CSV.')
  }

  return (
    <DeveloperLayout>
      <div className="space-y-5">
        {/* Header */}
        {(syncing || isLive || liveNotice || (isSignedIn && !canListUsers)) && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-2.5 text-xs shadow-2xs ${
              isLive
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            {syncing
              ? 'Loading users from the server...'
              : isLive
                ? `Live: ${liveTotal} user${liveTotal === 1 ? '' : 's'} from teams you own or administer. Customers, subscriptions, engagement and reports are still demo data.`
                : (liveNotice ?? 'Only team Owners and Admins can list users. Showing demo data.')}
          </div>
        )}
        <PageHero
          art="team"
          title="Customers"
          description="The people using your agents, what they are subscribed to and what they can access."
        >
              <Button
                type="button"
                variant="outline"
                onClick={() => (isLive ? navigate('/app/teams') : setInviteOpen(true))}
                title={isLive ? 'People join through team invitations on the Team page' : undefined}
                className="h-9 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-semibold text-ink hover:border-emerald-200 hover:text-forge cursor-pointer"
              >
                <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                {isLive ? 'Invite via Team' : 'Invite User'}
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => setImportOpen(true)}
                disabled={isLive}
                title={isLive ? 'Bulk import has no API yet' : undefined}
                className="h-9 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-semibold text-ink hover:border-emerald-200 hover:text-forge cursor-pointer"
              >
                <Upload className="mr-1.5 h-3.5 w-3.5" />
                Import Users
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={handleExportUsers}
                className="h-9 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-semibold text-ink hover:border-emerald-200 hover:text-forge cursor-pointer"
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Export
              </Button>
</PageHero>

        {feedback && (
          <div
            role={feedback.ok ? 'status' : 'alert'}
            className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium ${
              feedback.ok
                ? 'border-teal-200 bg-teal-50/80 text-forge'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            <span className="flex items-center gap-2">
              {feedback.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              {feedback.message}
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs font-semibold underline hover:text-ink cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <UserStats />

        <UserManagementTabs activeTab={activeTab} onTabChange={setActiveTab} />

        {activeTab === 'overview' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              <div className="xl:col-span-7">
                <UserGrowthChart />
              </div>
              <div className="xl:col-span-5">
                <UsersByTypeDonut />
              </div>
            </div>

            <CustomerSegmentsAndActivity
              onSelectSegment={(plan) => {
                setSegmentFilter(plan)
                setActiveTab('customers')
              }}
              onViewAllCustomers={() => {
                setSegmentFilter('All')
                setActiveTab('customers')
              }}
            />

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              <div className="xl:col-span-7">
                <CustomersCRMPanel
                  compact
                  onViewAll={() => {
                    setSegmentFilter('All')
                    setActiveTab('customers')
                  }}
                  onFeedback={setFeedback}
                />
              </div>

              <div className="space-y-5 xl:col-span-5">
                <section
                  aria-label="Quick Actions"
                  className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
                >
                  <div className="mb-3 flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
                      <Zap className="h-4 w-4" />
                    </span>
                    <h2 className="font-display text-base font-bold text-ink">
                      Quick Actions
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {[
                      {
                        label: 'Invite User',
                        icon: UserPlus,
                        onClick: () =>
                          isLive ? navigate('/app/teams') : setInviteOpen(true),
                      },
                      {
                        label: 'Manage Users',
                        icon: Users,
                        onClick: () => setActiveTab('users'),
                      },
                      {
                        label: 'Manage Roles',
                        icon: Shield,
                        onClick: () => setActiveTab('access-roles'),
                      },
                      {
                        label: 'View Reports',
                        icon: BarChart3,
                        onClick: () => setActiveTab('reports'),
                      },
                    ].map((act) => {
                      const Icon = act.icon
                      return (
                        <button
                          key={act.label}
                          type="button"
                          onClick={act.onClick}
                          className="flex flex-col items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 text-center transition-all hover:border-emerald-200 hover:bg-emerald-50/40 cursor-pointer"
                        >
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-forge">
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="font-display text-xs font-bold text-ink">
                            {act.label}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </section>

                <section
                  aria-label="Build and Grow Your Customer Base"
                  className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-forge via-forge-deep to-forge-deep p-5 text-on-primary shadow-md sm:flex-row sm:items-center"
                >
                  <div>
                    <h3 className="font-display text-base font-bold">
                      Build & Grow Your Customer Base
                    </h3>
                    <p className="mt-1 text-xs text-white/75">
                      Onboard users, manage access, track subscriptions and
                      deliver a great agent experience.
                    </p>
                  </div>

                  <Link
                    to="/app/wallet"
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-white px-4 text-xs font-bold text-forge shadow-sm hover:bg-emerald-50"
                  >
                    <span>Explore Tools</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </section>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'users' && <UsersTablePanel onFeedback={setFeedback} />}

        {activeTab === 'customers' && (
          <CustomersCRMPanel
            initialPlanFilter={segmentFilter}
            onFeedback={setFeedback}
          />
        )}

        {activeTab === 'subscriptions' && (
          <SubscriptionsPanel onFeedback={setFeedback} />
        )}

        {activeTab === 'access-roles' && (
          <UserRolesPanel onFeedback={setFeedback} />
        )}

        {activeTab === 'engagement' && (
          <UserEngagementPanel onFeedback={setFeedback} />
        )}

        {activeTab === 'reports' && (
          <UserReportsPanel onFeedback={setFeedback} />
        )}

        {activeTab === 'settings' && (
          <UserSettingsPanel onFeedback={setFeedback} />
        )}
      </div>

      <InviteUserModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onInvited={setFeedback}
      />

      <ImportUsersModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={setFeedback}
      />
    </DeveloperLayout>
  )
}
