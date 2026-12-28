import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, RotateCcw, Save, Settings, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTeamStore } from '@/features/team/store/useTeamStore'
import type { TeamSettingsState } from '@/features/team/types/teamTypes'

interface TeamSettingsPanelProps {
  onFeedback?: (msg: string, ok?: boolean) => void
}

export function TeamSettingsPanel({ onFeedback }: TeamSettingsPanelProps) {
  const { settings, workspaces, roles, saveSettings, resetSettings, mode } = useTeamStore()
  const [draft, setDraft] = useState<TeamSettingsState>(settings)

  useEffect(() => {
    setDraft(settings)
  }, [settings])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const result = await saveSettings(draft)
    onFeedback?.(result.message, result.ok)
  }

  const handleReset = () => {
    resetSettings()
    onFeedback?.('Team settings reset to defaults (demo).')
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-mint text-forge">
              <Settings className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-ink">
                Team & Collaboration Settings
              </h2>
              <p className="text-xs text-slate-500">
                {mode === 'live'
                  ? 'Team name and description are saved to the server; other preferences are local.'
                  : 'Preferences persist in localStorage only (frontend demo).'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/dev/customers"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-xs font-medium text-ink hover:border-forge/40 hover:text-forge"
            >
              <Users className="h-3.5 w-3.5" />
              User Management
            </Link>
            <Link
              to="/app/notifications"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-xs font-medium text-ink hover:border-forge/40 hover:text-forge"
            >
              <Bell className="h-3.5 w-3.5" />
              Notification Center
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* General Settings */}
        <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
          <h3 className="font-display text-base font-bold text-ink">General</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Organization identity and default workspace configuration.
          </p>

          <div className="mt-4 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Team Name
              </label>
              <input
                type="text"
                value={draft.teamName}
                onChange={(e) => setDraft({ ...draft, teamName: e.target.value })}
                className="h-9 w-full rounded-xl border border-line px-3 text-sm outline-none focus:border-forge"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Team Description
              </label>
              <textarea
                rows={3}
                value={draft.teamDescription}
                onChange={(e) => setDraft({ ...draft, teamDescription: e.target.value })}
                className="w-full rounded-xl border border-line p-3 text-sm outline-none focus:border-forge"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Default Workspace
                </label>
                <select
                  value={draft.defaultWorkspace}
                  onChange={(e) => setDraft({ ...draft, defaultWorkspace: e.target.value })}
                  className="h-9 w-full rounded-xl border border-line bg-white px-3 text-xs outline-none focus:border-forge"
                >
                  {workspaces.map((w) => (
                    <option key={w.id} value={w.name}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Timezone
                </label>
                <select
                  value={draft.timezone}
                  onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}
                  className="h-9 w-full rounded-xl border border-line bg-white px-3 text-xs outline-none focus:border-forge"
                >
                  <option value="Asia/Kolkata (IST)">Asia/Kolkata (IST)</option>
                  <option value="UTC">UTC</option>
                  <option value="America/New_York (EST)">America/New_York (EST)</option>
                  <option value="Europe/London (GMT)">Europe/London (GMT)</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Member Settings */}
        <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
          <h3 className="font-display text-base font-bold text-ink">Member Governance</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Default onboarding roles and invitation approval policies.
          </p>

          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Default Member Role
                </label>
                <select
                  value={draft.defaultMemberRole}
                  onChange={(e) => setDraft({ ...draft, defaultMemberRole: e.target.value })}
                  className="h-9 w-full rounded-xl border border-line bg-white px-3 text-xs outline-none focus:border-forge"
                >
                  {roles
                    .filter((r) => r.name !== 'Owner')
                    .map((r) => (
                      <option key={r.id} value={r.name}>
                        {r.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Default Workspace Access
                </label>
                <select
                  value={draft.defaultWorkspaceAccess}
                  onChange={(e) =>
                    setDraft({ ...draft, defaultWorkspaceAccess: e.target.value })
                  }
                  className="h-9 w-full rounded-xl border border-line bg-white px-3 text-xs outline-none focus:border-forge"
                >
                  <option value="Assigned Workspace Only">Assigned Workspace Only</option>
                  <option value="All Public Workspaces">All Public Workspaces</option>
                  <option value="Read-Only Across Team">Read-Only Across Team</option>
                </select>
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-bg p-3">
              <div>
                <p className="text-xs font-semibold text-ink">Allow Team Invitations</p>
                <p className="text-xs text-slate-500">
                  Admins and authorized developers can invite collaborators.
                </p>
              </div>
              <input
                type="checkbox"
                checked={draft.allowInvitations}
                onChange={(e) => setDraft({ ...draft, allowInvitations: e.target.checked })}
                className="h-4 w-4 accent-forge"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-bg p-3">
              <div>
                <p className="text-xs font-semibold text-ink">Require Owner Approval</p>
                <p className="text-xs text-slate-500">
                  Pending invitations to Admin roles require Owner sign-off.
                </p>
              </div>
              <input
                type="checkbox"
                checked={draft.requireOwnerApproval}
                onChange={(e) =>
                  setDraft({ ...draft, requireOwnerApproval: e.target.checked })
                }
                className="h-4 w-4 accent-forge"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Collaboration Notifications */}
      <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
        <h3 className="font-display text-base font-bold text-ink">
          Collaboration Notifications
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Choose which simulated team events generate in-app collaboration alerts.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            {
              key: 'activity' as const,
              title: 'Team Activity Digest',
              desc: 'Daily summary of workspace edits and deployments.',
            },
            {
              key: 'sharedAgent' as const,
              title: 'Shared Agent Updates',
              desc: 'Notify when an agent is shared or updated in a workspace.',
            },
            {
              key: 'workflowUpdate' as const,
              title: 'Workflow Changes',
              desc: 'Notify when shared multi-agent workflows are modified.',
            },
            {
              key: 'invitation' as const,
              title: 'Invitation Responses',
              desc: 'Notify when invited members accept or expire.',
            },
          ].map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-bg p-3.5"
            >
              <div>
                <p className="text-xs font-semibold text-ink">{item.title}</p>
                <p className="text-xs text-slate-500">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={draft.notifications[item.key]}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    notifications: {
                      ...draft.notifications,
                      [item.key]: e.target.checked,
                    },
                  })
                }
                className="h-4 w-4 accent-forge"
              />
            </label>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            className="rounded-xl border-line"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Reset to Defaults
          </Button>
          <Button
            type="submit"
            className="rounded-xl bg-forge text-on-primary hover:bg-forge-deep"
          >
            <Save className="mr-1.5 h-3.5 w-3.5" />
            Save Settings
          </Button>
        </div>
      </div>
    </form>
  )
}
