import { useState } from 'react'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useUserManagementStore } from '@/features/users/store/useUserManagementStore'
import type { UserAccountType } from '@/features/users/types/userManagementTypes'
import { cn } from '@/lib/utils'

export function UserSettingsPanel({
  onFeedback,
}: {
  onFeedback?: (msg: string) => void
}) {
  const preferences = useUserManagementStore((s) => s.preferences)
  const updatePreferences = useUserManagementStore((s) => s.updatePreferences)

  const [prefs, setPrefs] = useState(preferences)

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    updatePreferences(prefs)
    onFeedback?.('Saved user & customer demo preferences locally.')
  }

  return (
    <form onSubmit={handleSave} className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      <section className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card xl:col-span-6">
        <h2 className="font-display text-base font-bold text-ink">
          Account & Customer Settings (Demo)
        </h2>
        <div className="mt-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-medium text-slate-600">
              Default Account Type
            </span>
            <select
              value={prefs.defaultAccountType}
              onChange={(e) =>
                setPrefs({
                  ...prefs,
                  defaultAccountType: e.target.value as UserAccountType,
                })
              }
              className="h-8 w-36 rounded-lg border border-slate-200 bg-white px-2"
            >
              <option value="Free">Free</option>
              <option value="Paid">Paid</option>
              <option value="Team">Team</option>
              <option value="Enterprise">Enterprise</option>
            </select>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-medium text-slate-600">Default Role</span>
            <select
              value={prefs.defaultRole}
              onChange={(e) =>
                setPrefs({ ...prefs, defaultRole: e.target.value })
              }
              className="h-8 w-36 rounded-lg border border-slate-200 bg-white px-2"
            >
              <option value="Customer">Customer</option>
              <option value="Viewer">Viewer</option>
              <option value="Developer">Developer</option>
            </select>
          </div>

          {(
            [
              ['registrationEnabled', 'User registration toggle'],
              ['emailVerificationRequired', 'Email verification (demo)'],
              ['activityTracking', 'Customer activity tracking'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="flex items-center justify-between">
              <span className="font-medium text-slate-600">{label}</span>
              <button
                type="button"
                role="switch"
                aria-checked={prefs[key]}
                onClick={() => setPrefs({ ...prefs, [key]: !prefs[key] })}
                className={cn(
                  'relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer',
                  prefs[key] ? 'bg-forge-bright' : 'bg-slate-300'
                )}
              >
                <span
                  className={cn(
                    'inline-block h-4 w-4 rounded-full bg-white shadow-2xs transition-transform',
                    prefs[key] ? 'translate-x-4' : 'translate-x-0.5'
                  )}
                />
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card xl:col-span-6">
        <h2 className="font-display text-base font-bold text-ink">
          Notification Triggers (Demo)
        </h2>
        <div className="mt-4 space-y-2.5 text-xs">
          {(
            [
              ['newUser', 'New user registration'],
              ['newCustomer', 'New customer'],
              ['subscriptionCreated', 'Subscription created'],
              ['subscriptionCancelled', 'Subscription cancelled'],
              ['customerInactive', 'Customer inactive'],
              ['usageLimitReached', 'Usage limit reached'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="flex items-center justify-between">
              <span className="font-medium text-slate-600">{label}</span>
              <button
                type="button"
                role="switch"
                aria-checked={prefs.notifications[key]}
                onClick={() =>
                  setPrefs({
                    ...prefs,
                    notifications: {
                      ...prefs.notifications,
                      [key]: !prefs.notifications[key],
                    },
                  })
                }
                className={cn(
                  'relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer',
                  prefs.notifications[key] ? 'bg-forge-bright' : 'bg-slate-300'
                )}
              >
                <span
                  className={cn(
                    'inline-block h-4 w-4 rounded-full bg-white shadow-2xs transition-transform',
                    prefs.notifications[key] ? 'translate-x-4' : 'translate-x-0.5'
                  )}
                />
              </button>
            </div>
          ))}
        </div>

        <Button
          type="submit"
          className="mt-5 h-9 w-full rounded-xl bg-forge text-xs font-semibold text-on-primary hover:bg-forge-deep cursor-pointer"
        >
          <Check className="mr-1.5 h-3.5 w-3.5" />
          Save Preferences
        </Button>
      </section>
    </form>
  )
}
