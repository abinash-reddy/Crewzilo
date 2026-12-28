import { useState } from 'react'
import { Check, RotateCcw, Settings, Share2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useNotificationsStore } from '@/features/notifications/store/useNotificationsStore'
import type { FrequencyOption } from '@/features/notifications/types/notificationTypes'
import { cn } from '@/lib/utils'

export function OverviewPrefsAndChannels({
  onFeedback,
}: {
  onFeedback?: (msg: string) => void
}) {
  const preferences = useNotificationsStore((s) => s.preferences)
  const toggleCategoryPref = useNotificationsStore((s) => s.toggleCategoryPref)
  const toggleChannelPref = useNotificationsStore((s) => s.toggleChannelPref)

  return (
    <div className="space-y-5">
      <section
        aria-label="Notification Preferences Summary"
        className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
      >
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
            <Settings className="h-4 w-4" />
          </span>
          <h2 className="font-display text-base font-bold text-ink">
            Notification Preferences
          </h2>
        </div>

        <div className="space-y-2.5 text-xs">
          {(
            [
              ['agentUpdates', 'Agent Updates'],
              ['paymentBilling', 'Payment & Billing'],
              ['userSubscription', 'User & Subscription'],
              ['securityAlerts', 'Security Alerts'],
              ['systemUpdates', 'System Updates'],
            ] as const
          ).map(([key, label]) => {
            const on = preferences.categories[key]
            return (
              <div key={key} className="flex items-center justify-between">
                <span className="font-medium text-ink">{label}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  onClick={() => {
                    toggleCategoryPref(key)
                    onFeedback?.(`Updated "${label}" preference (Demo).`)
                  }}
                  className={cn(
                    'relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer',
                    on ? 'bg-forge-bright' : 'bg-slate-300'
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-4 w-4 rounded-full bg-white shadow-2xs transition-transform',
                      on ? 'translate-x-4' : 'translate-x-0.5'
                    )}
                  />
                </button>
              </div>
            )
          })}
        </div>
      </section>

      <section
        aria-label="Notification Channels Summary"
        className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
      >
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
            <Share2 className="h-4 w-4" />
          </span>
          <h2 className="font-display text-base font-bold text-ink">
            Notification Channels
          </h2>
        </div>

        <div className="space-y-2.5 text-xs">
          {(
            [
              ['email', 'Email Notifications', 'Demo simulation'],
              ['push', 'Push Notifications', 'Demo simulation'],
              ['slack', 'Slack Integration', 'Planned'],
              ['webhooks', 'Webhook Notifications', 'Planned'],
            ] as const
          ).map(([key, label, tag]) => {
            const on = preferences.channels[key]
            return (
              <div key={key} className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-ink">{label}</p>
                  <p className="text-xs text-slate-400">{tag}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  onClick={() => {
                    toggleChannelPref(key)
                    onFeedback?.(`Updated "${label}" channel (Demo).`)
                  }}
                  className={cn(
                    'relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer',
                    on ? 'bg-forge-bright' : 'bg-slate-300'
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-4 w-4 rounded-full bg-white shadow-2xs transition-transform',
                      on ? 'translate-x-4' : 'translate-x-0.5'
                    )}
                  />
                </button>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

export function NotificationPreferencesPanel({
  onFeedback,
}: {
  onFeedback?: (msg: string) => void
}) {
  const preferences = useNotificationsStore((s) => s.preferences)
  const savePreferences = useNotificationsStore((s) => s.savePreferences)
  const resetPreferences = useNotificationsStore((s) => s.resetPreferences)

  const [draft, setDraft] = useState(preferences)
  const [dirty, setDirty] = useState(false)

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    savePreferences(draft)
    setDirty(false)
    onFeedback?.('Saved notification preferences locally (Demo).')
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card">
        <div>
          <h2 className="font-display text-base font-bold text-ink">
            Notification Preferences Center (Demo)
          </h2>
          <p className="text-xs text-slate-500">
            {dirty
              ? 'You have unsaved local preference changes.'
              : 'All changes are persisted locally in your browser.'}
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              resetPreferences()
              setDirty(false)
              onFeedback?.('Reset notification preferences to defaults.')
            }}
            className="h-8 rounded-xl text-xs cursor-pointer"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Reset Defaults
          </Button>
          <Button
            type="submit"
            className="h-8 rounded-xl bg-forge px-3.5 text-xs font-semibold text-on-primary cursor-pointer"
          >
            <Check className="mr-1.5 h-3.5 w-3.5" />
            Save Changes
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <section className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card xl:col-span-6">
          <h3 className="mb-3 font-display text-sm font-bold text-ink">
            Delivery Frequency & Quiet Hours (Demo)
          </h3>
          <div className="space-y-3 text-xs">
            {Object.entries(draft.frequency).map(([cat, freq]) => (
              <div key={cat} className="flex items-center justify-between">
                <span className="font-medium text-slate-600">{cat}</span>
                <select
                  value={freq}
                  onChange={(e) => {
                    setDirty(true)
                    setDraft({
                      ...draft,
                      frequency: {
                        ...draft.frequency,
                        [cat]: e.target.value as FrequencyOption,
                      },
                    })
                  }}
                  className="h-8 w-36 rounded-lg border border-slate-200 bg-white px-2"
                >
                  <option value="Instant">Instant</option>
                  <option value="Daily digest">Daily digest</option>
                  <option value="Weekly digest">Weekly digest</option>
                  <option value="Off">Off</option>
                </select>
              </div>
            ))}

            <div className="border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-ink">
                  Enable Quiet Hours
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.quietHours.enabled}
                  onClick={() => {
                    setDirty(true)
                    setDraft({
                      ...draft,
                      quietHours: {
                        ...draft.quietHours,
                        enabled: !draft.quietHours.enabled,
                      },
                    })
                  }}
                  className={cn(
                    'relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer',
                    draft.quietHours.enabled ? 'bg-forge-bright' : 'bg-slate-300'
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-4 w-4 rounded-full bg-white shadow-2xs transition-transform',
                      draft.quietHours.enabled
                        ? 'translate-x-4'
                        : 'translate-x-0.5'
                    )}
                  />
                </button>
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-2">
                <input
                  type="time"
                  value={draft.quietHours.startTime}
                  onChange={(e) => {
                    setDirty(true)
                    setDraft({
                      ...draft,
                      quietHours: {
                        ...draft.quietHours,
                        startTime: e.target.value,
                      },
                    })
                  }}
                  className="h-8 rounded-lg border border-slate-200 px-2"
                />
                <input
                  type="time"
                  value={draft.quietHours.endTime}
                  onChange={(e) => {
                    setDirty(true)
                    setDraft({
                      ...draft,
                      quietHours: {
                        ...draft.quietHours,
                        endTime: e.target.value,
                      },
                    })
                  }}
                  className="h-8 rounded-lg border border-slate-200 px-2"
                />
                <select
                  value={draft.quietHours.timezone}
                  onChange={(e) => {
                    setDirty(true)
                    setDraft({
                      ...draft,
                      quietHours: {
                        ...draft.quietHours,
                        timezone: e.target.value,
                      },
                    })
                  }}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2"
                >
                  <option value="UTC">UTC</option>
                  <option value="IST">IST</option>
                  <option value="EST">EST</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card xl:col-span-6">
          <h3 className="mb-3 font-display text-sm font-bold text-ink">
            Alert Thresholds (Demo)
          </h3>
          <div className="space-y-3 text-xs">
            {[
              ['failureRatePct', 'Execution Failure Rate (%)'],
              ['responseTimeSec', 'Response Time (seconds)'],
              ['apiUsagePct', 'API Usage (%)'],
              ['c402SpendAda', 'C402 Spending (ADA)'],
            ].map(([key, label]) => (
              <div key={key} className="flex items-center justify-between">
                <label className="font-medium text-slate-600">{label}</label>
                <input
                  type="number"
                  value={
                    draft.thresholds[
                      key as keyof typeof draft.thresholds
                    ]
                  }
                  onChange={(e) => {
                    setDirty(true)
                    setDraft({
                      ...draft,
                      thresholds: {
                        ...draft.thresholds,
                        [key]: Number(e.target.value) || 0,
                      },
                    })
                  }}
                  className="h-8 w-24 rounded-lg border border-slate-200 px-2.5 text-right font-semibold"
                />
              </div>
            ))}
          </div>
        </section>
      </div>
    </form>
  )
}
