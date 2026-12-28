import { PageHero } from '@/components/ui/PageHero'
import { useEffect, useState, type FormEvent } from 'react'
import { useAuthStore } from '@/features/auth/store/useAuthStore'
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Crown,
  Eye,
  Plus,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { DeveloperLayout } from '@/components/developer/DeveloperLayout'
import { Button } from '@/components/ui/button'
import { InvitationResponseBanner } from '@/features/team/components/InvitationResponseBanner'
import { InvitationsPanel } from '@/features/team/components/InvitationsPanel'
import { InviteMemberModal } from '@/features/team/components/InviteMemberModal'
import { TeamActivityPanel } from '@/features/team/components/TeamActivityPanel'
import { TeamMembersTable } from '@/features/team/components/TeamMembersTable'
import { TeamRolesMatrixPanel } from '@/features/team/components/TeamRolesMatrixPanel'
import { TeamSettingsPanel } from '@/features/team/components/TeamSettingsPanel'
import { TeamStats } from '@/features/team/components/TeamStats'
import { TeamTabs } from '@/features/team/components/TeamTabs'
import { WorkspacesPanel } from '@/features/team/components/WorkspacesPanel'
import { useTeamStore } from '@/features/team/store/useTeamStore'
import type { TeamTabId } from '@/features/team/types/teamTypes'

const ROLE_SUMMARIES = [
  {
    name: 'Owner',
    summary: 'Full access',
    icon: Crown,
    cls: 'bg-amber-50 text-amber-600',
  },
  {
    name: 'Admin',
    summary: 'Manage team',
    icon: ShieldCheck,
    cls: 'bg-mint text-forge',
  },
  {
    name: 'Developer',
    summary: 'Build & deploy',
    icon: Code2,
    cls: 'bg-sky-50 text-sky-600',
  },
  {
    name: 'Collaborator',
    summary: 'Edit & share',
    icon: Users,
    cls: 'bg-emerald-50 text-forge-bright',
  },
  {
    name: 'Viewer',
    summary: 'View only',
    icon: Eye,
    cls: 'bg-slate-100 text-slate-600',
  },
]

export function TeamManagementPage() {
  const mode = useTeamStore((s) => s.mode)
  const teams = useTeamStore((s) => s.teams)
  const activeTeamId = useTeamStore((s) => s.activeTeamId)
  const myRole = useTeamStore((s) => s.myRole)
  const syncing = useTeamStore((s) => s.syncing)
  const syncError = useTeamStore((s) => s.syncError)
  const memberCount = useTeamStore((s) => s.members.length)
  const workspaceCount = useTeamStore((s) => s.workspaces.length)
  const loadLive = useTeamStore((s) => s.loadLive)
  const switchToDemoData = useTeamStore((s) => s.switchToDemoData)
  const selectTeam = useTeamStore((s) => s.selectTeam)
  const createTeam = useTeamStore((s) => s.createTeam)
  const isSignedIn = useAuthStore((s) => s.accessToken !== null)
  const isBootstrapping = useAuthStore((s) => s.isBootstrapping)

  const [activeTab, setActiveTab] = useState<TeamTabId>('overview')
  const [inviteOpen, setInviteOpen] = useState(false)
  const [feedback, setFeedback] = useState<{ message: string; ok: boolean } | null>(null)
  const [newTeamName, setNewTeamName] = useState('')
  const [newTeamDescription, setNewTeamDescription] = useState('')
  const [creatingTeam, setCreatingTeam] = useState(false)

  const notify = (message: string, ok = true) => setFeedback({ message, ok })
  const isLive = mode === 'live'
  const needsTeam = isLive && !syncing && !syncError && teams.length === 0

  // Signed in -> real team data from the API; signed out -> local demo data.
  // Keyed on sign-in state (not the token) so silent token refreshes don't refetch.
  useEffect(() => {
    if (isBootstrapping) return
    if (isSignedIn) void loadLive()
    else switchToDemoData()
  }, [isSignedIn, isBootstrapping, loadLive, switchToDemoData])

  useEffect(() => {
    if (!feedback) return
    // Messages carrying a link (dev invitation preview) stay until dismissed.
    if (feedback.message.includes('http')) return
    const timer = window.setTimeout(() => setFeedback(null), feedback.ok ? 4000 : 7000)
    return () => window.clearTimeout(timer)
  }, [feedback])

  const handleCreateTeam = async (e: FormEvent) => {
    e.preventDefault()
    if (newTeamName.trim().length < 2) {
      notify('Team name must be at least 2 characters.', false)
      return
    }
    setCreatingTeam(true)
    const result = await createTeam(newTeamName, newTeamDescription)
    setCreatingTeam(false)
    notify(result.message, result.ok)
    if (result.ok) {
      setNewTeamName('')
      setNewTeamDescription('')
    }
  }

  return (
    <DeveloperLayout>
      <div className="space-y-6">
        <PageHero
          art="team"
          title="Teams & roles"
          description="Invite people, share workspaces and decide who can build, publish and run."
          badge={syncing
                      ? 'Syncing...'
                      : isLive
                        ? `Live · ${memberCount} Members · ${workspaceCount} Workspaces`
                        : 'Demo data · sign in for your real team'}
        >
              <Button
                onClick={() => setInviteOpen(true)}
                disabled={needsTeam}
                className="h-10 rounded-xl bg-gradient-to-r from-forge to-forge-deep px-4 text-sm font-semibold text-on-primary shadow-sm shadow-forge/25 hover:opacity-95"
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Invite Member
              </Button>
                {isLive && teams.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-white/80">
                    <label htmlFor="active-team" className="font-semibold">
                      Team
                    </label>
                    <select
                      id="active-team"
                      value={activeTeamId ?? ''}
                      onChange={(e) => void selectTeam(e.target.value)}
                      className="h-8 rounded-lg border border-line bg-white px-2 text-xs font-medium text-ink"
                    >
                      {teams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    {myRole && (
                      <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium text-white/80">
                        Your role: {myRole}
                      </span>
                    )}
                  </div>
                )}
        </PageHero>

        {/* Feedback Toast */}
        {feedback && (
          <div
            role={feedback.ok ? 'status' : 'alert'}
            className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-medium shadow-2xs ${
              feedback.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2 break-all">
              {feedback.ok ? (
                <CheckCircle2 className="h-4 w-4 text-forge-bright" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-red-500" />
              )}
              {feedback.message}
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {isSignedIn && <InvitationResponseBanner onResult={notify} />}

        {syncError && (
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Could not load your team from the server: {syncError}
            </span>
            <button type="button" onClick={() => void loadLive()} className="font-semibold hover:underline">
              Retry
            </button>
          </div>
        )}

        {needsTeam && (
          <form
            onSubmit={handleCreateTeam}
            className="rounded-2xl border border-dashed border-forge/40 bg-white p-6 shadow-xs"
          >
            <h2 className="font-display text-lg font-bold text-ink">Create your first team</h2>
            <p className="mt-1 text-sm text-slate-500">
              You are not a member of any team yet. Create one to invite people and set up
              workspaces. You will be its Owner.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
              <input
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                placeholder="Team name"
                aria-label="Team name"
                maxLength={120}
                className="h-10 rounded-xl border border-line px-3 text-sm"
              />
              <input
                value={newTeamDescription}
                onChange={(e) => setNewTeamDescription(e.target.value)}
                placeholder="Description (optional)"
                aria-label="Team description"
                maxLength={500}
                className="h-10 rounded-xl border border-line px-3 text-sm"
              />
              <Button
                type="submit"
                disabled={creatingTeam}
                className="h-10 rounded-xl bg-forge px-4 text-sm font-semibold text-on-primary"
              >
                {creatingTeam ? 'Creating...' : 'Create Team'}
              </Button>
            </div>
          </form>
        )}

        {/* KPI Cards */}
        <TeamStats />

        {/* Navigation Tabs */}
        <TeamTabs activeTab={activeTab} onTabChange={setActiveTab} />

        {/* Active Tab Content */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="xl:col-span-8">
              <TeamMembersTable
                onInviteMember={() => setInviteOpen(true)}
                onFeedback={notify}
              />
            </div>

            <div className="space-y-6 xl:col-span-4">
              <TeamActivityPanel
                compact
                onViewAll={() => setActiveTab('activity')}
              />

              <WorkspacesPanel
                compact
                onViewAll={() => setActiveTab('workspaces')}
                onFeedback={notify}
              />

              {/* Roles & Permissions Overview */}
              <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
                <div className="mb-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-forge" />
                    <h3 className="font-display text-base font-bold text-ink">
                      Roles & Permissions Overview
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('roles')}
                    className="text-xs font-semibold text-forge hover:underline"
                  >
                    Manage Roles →
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
                  {ROLE_SUMMARIES.map((item) => {
                    const Icon = item.icon
                    return (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => setActiveTab('roles')}
                        className="flex flex-col items-center rounded-xl border border-line bg-bg p-2.5 text-center transition-colors hover:border-forge/35 hover:bg-white"
                      >
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-lg ${item.cls}`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="mt-2 text-xs font-bold text-ink">
                          {item.name}
                        </span>
                        <span className="mt-0.5 text-xs text-slate-500">
                          {item.summary}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'members' && (
          <TeamMembersTable
            showViewToggle
            onInviteMember={() => setInviteOpen(true)}
            onFeedback={notify}
          />
        )}

        {activeTab === 'invitations' && (
          <InvitationsPanel
            onInviteClick={() => setInviteOpen(true)}
            onFeedback={notify}
          />
        )}

        {activeTab === 'workspaces' && <WorkspacesPanel onFeedback={notify} />}

        {activeTab === 'roles' && <TeamRolesMatrixPanel onFeedback={notify} />}

        {activeTab === 'activity' && <TeamActivityPanel />}

        {activeTab === 'settings' && <TeamSettingsPanel onFeedback={notify} />}
      </div>

      <InviteMemberModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onInvited={(msg) => notify(msg)}
      />
    </DeveloperLayout>
  )
}
