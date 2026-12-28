import { brand } from '@/config/brand'
import { useEffect, useState } from 'react'
import {
  Accessibility,
  Bell,
  Monitor,
  Moon,
  Save,
  SlidersHorizontal,
  Sun,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  LANGUAGE_OPTIONS,
  TIMEZONE_OPTIONS,
  WORKSPACE_OPTIONS,
} from '@/features/settings/data/mockSettingsData'
import { useSettingsStore } from '@/features/settings/store/useSettingsStore'
import type { DemoPreferences, DemoThemeMode } from '@/features/settings/types/settingsTypes'

interface PreferencesPanelProps {
  onFeedback: (msg: string) => void
}

export function PreferencesPanel({ onFeedback }: PreferencesPanelProps) {
  const { preferences, savePreferences } = useSettingsStore()
  const [draft, setDraft] = useState<DemoPreferences>(preferences)

  useEffect(() => {
    setDraft(preferences)
  }, [preferences])

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    savePreferences(draft)
    onFeedback('Platform preferences saved to localStorage (demo).')
  }

  const themeOptions: { id: DemoThemeMode; label: string; icon: typeof Sun }[] = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'System', icon: Monitor },
  ]

  const notificationItems: {
    key: keyof DemoPreferences['notifications']
    title: string
    desc: string
  }[] = [
    {
      key: 'productAnnouncements',
      title: 'Product Announcements',
      desc: `New ${brand.name} features, models, and release notes.`,
    },
    {
      key: 'agentExecutionAlerts',
      title: 'Agent Execution Alerts',
      desc: 'Notify on agent runtime errors or latency spikes.',
    },
    {
      key: 'workflowUpdates',
      title: 'Workflow Updates',
      desc: 'Status updates for multi-agent workflow runs.',
    },
    {
      key: 'paymentNotifications',
      title: 'Payment Notifications',
      desc: 'C402 usage charges and demo ADA settlement notices.',
    },
    {
      key: 'securityAlerts',
      title: 'Security Alerts',
      desc: 'Login activity and API key permission changes.',
    },
    {
      key: 'teamActivity',
      title: 'Team Activity',
      desc: 'Workspace invitations and shared agent updates.',
    },
    {
      key: 'weeklySummaries',
      title: 'Weekly Summaries',
      desc: 'Weekly digest of executions and earnings.',
    },
  ]

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Appearance, Language, Timezone, Workspace */}
        <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-forge" />
            <h2 className="font-display text-base font-bold text-ink">
              Appearance & Localization
            </h2>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">
                Theme (Applies Demo Preview on This Page)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {themeOptions.map((opt) => {
                  const Icon = opt.icon
                  const active = draft.theme === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft({ ...draft, theme: opt.id })}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition-all ${
                        active
                          ? 'border-forge bg-mint text-forge'
                          : 'border-line bg-bg text-slate-600 hover:border-forge/30'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Language
              </label>
              <select
                value={draft.language}
                onChange={(e) => setDraft({ ...draft, language: e.target.value })}
                className="h-9 w-full rounded-xl border border-line bg-white px-3 text-xs outline-none focus:border-forge"
              >
                {LANGUAGE_OPTIONS.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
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
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Default Workspace
              </label>
              <select
                value={draft.defaultWorkspace}
                onChange={(e) =>
                  setDraft({ ...draft, defaultWorkspace: e.target.value })
                }
                className="h-9 w-full rounded-xl border border-line bg-white px-3 text-xs outline-none focus:border-forge"
              >
                {WORKSPACE_OPTIONS.map((ws) => (
                  <option key={ws} value={ws}>
                    {ws}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Accessibility */}
        <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <Accessibility className="h-4 w-4 text-forge" />
            <h2 className="font-display text-base font-bold text-ink">
              Accessibility Preferences
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Customize motion, layout density, and visual contrast for your workspace.
          </p>

          <div className="mt-4 space-y-3">
            {[
              {
                key: 'reducedMotion' as const,
                title: 'Reduced Motion',
                desc: 'Minimize decorative transitions and animations.',
              },
              {
                key: 'compactLayout' as const,
                title: 'Compact Layout',
                desc: 'Tighter card padding and denser information rows.',
              },
              {
                key: 'increasedContrast' as const,
                title: 'Increased Contrast',
                desc: 'Stronger border and text contrast for readability.',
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
                  checked={draft.accessibility[item.key]}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      accessibility: {
                        ...draft.accessibility,
                        [item.key]: e.target.checked,
                      },
                    })
                  }
                  className="h-4 w-4 accent-forge"
                />
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Notification Preferences */}
      <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-forge" />
          <h2 className="font-display text-base font-bold text-ink">
            Notification Preferences
          </h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {notificationItems.map((item) => (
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

        <div className="mt-5 flex justify-end border-t border-line pt-4">
          <Button
            type="submit"
            className="h-9 rounded-xl bg-forge px-4 text-xs font-semibold text-on-primary hover:bg-forge-deep"
          >
            <Save className="mr-1.5 h-3.5 w-3.5" />
            Save Preferences
          </Button>
        </div>
      </div>
    </form>
  )
}
