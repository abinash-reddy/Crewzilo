import { useState } from 'react'
import { Info, RotateCcw, Save, Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  LANGUAGE_OPTIONS,
  TIMEZONE_OPTIONS,
  WORKSPACE_OPTIONS,
} from '@/features/settings/data/mockSettingsData'
import { useSettingsStore } from '@/features/settings/store/useSettingsStore'
import type { DemoAccountInfo } from '@/features/settings/types/settingsTypes'

interface Identity {
  username: string
  email: string
  phone: string
}

interface AccountSettingsFormProps {
  onFeedback: (msg: string, ok?: boolean) => void
  /** Signed in: identity comes from the account and is saved to the server. */
  liveIdentity?: Identity
  onSaveIdentity?: (identity: Identity) => Promise<{ ok: boolean; message: string }>
}

export function AccountSettingsForm({
  onFeedback,
  liveIdentity,
  onSaveIdentity,
}: AccountSettingsFormProps) {
  const { profile, account, saveProfile, saveAccount, resetAccount } = useSettingsStore()
  const isLive = Boolean(liveIdentity && onSaveIdentity)
  const sourceIdentity: Identity = liveIdentity ?? {
    username: profile.username,
    email: profile.email,
    phone: profile.phone,
  }

  const [identity, setIdentity] = useState<Identity>(sourceIdentity)
  const [draft, setDraft] = useState<DemoAccountInfo>(account)
  const [saving, setSaving] = useState(false)

  // Follow upstream changes (load, save, reset) without an effect.
  const sourceKey = `${sourceIdentity.username}|${sourceIdentity.email}|${sourceIdentity.phone}`
  const [prevSourceKey, setPrevSourceKey] = useState(sourceKey)
  const [prevAccount, setPrevAccount] = useState(account)
  if (prevSourceKey !== sourceKey) {
    setPrevSourceKey(sourceKey)
    setIdentity(sourceIdentity)
  }
  if (prevAccount !== account) {
    setPrevAccount(account)
    setDraft(account)
  }

  const { username, email, phone } = identity
  const setUsername = (v: string) => setIdentity((i) => ({ ...i, username: v }))
  const setEmail = (v: string) => setIdentity((i) => ({ ...i, email: v }))
  const setPhone = (v: string) => setIdentity((i) => ({ ...i, phone: v }))

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextIdentity = {
      username: username.trim() || sourceIdentity.username,
      email: email.trim() || sourceIdentity.email,
      phone,
    }
    // Region, language, digest and similar preferences have no API yet.
    saveAccount(draft)

    if (isLive && onSaveIdentity) {
      setSaving(true)
      const result = await onSaveIdentity(nextIdentity)
      setSaving(false)
      onFeedback(
        result.ok
          ? `${result.message} Other account preferences are saved on this device only.`
          : result.message,
        result.ok
      )
      return
    }

    saveProfile({ ...profile, ...nextIdentity })
    onFeedback('Account settings saved on this device only (not signed in).')
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex items-start gap-2.5 rounded-2xl border border-forge/20 bg-mint/50 p-4 text-xs text-slate-700">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-forge" />
        <span>
          {isLive
            ? 'Username, email and phone are saved to your account. Changing your email requires verifying the new address. Other preferences on this tab are saved on this device only.'
            : "You're not signed in: account changes are stored in this browser's localStorage only."}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Account Information & Username */}
        <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-forge" />
            <h2 className="font-display text-base font-bold text-ink">
              Account Information & Identity
            </h2>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-forge"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Primary Email (Demo)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-forge"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Contact Phone
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-forge"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-line bg-bg p-3 text-xs">
              <div>
                <p className="text-xs text-slate-400">Account Created (Demo)</p>
                <p className="mt-0.5 font-semibold text-ink">{draft.createdAt}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Account Status</p>
                <p className="mt-0.5 font-semibold text-forge-bright">{draft.status}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Region, Workspace & Email Preferences */}
        <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
          <h2 className="font-display text-base font-bold text-ink">
            Region, Workspace & Email Preferences
          </h2>

          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Language
                </label>
                <select
                  value={draft.language}
                  onChange={(e) => setDraft({ ...draft, language: e.target.value })}
                  className="h-9 w-full rounded-xl border border-line bg-white px-3 text-xs outline-none focus:border-forge"
                >
                  {LANGUAGE_OPTIONS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Region
                </label>
                <select
                  value={draft.region}
                  onChange={(e) => setDraft({ ...draft, region: e.target.value })}
                  className="h-9 w-full rounded-xl border border-line bg-white px-3 text-xs outline-none focus:border-forge"
                >
                  <option value="India (APAC)">India (APAC)</option>
                  <option value="North America (US)">North America (US)</option>
                  <option value="Europe (EU)">Europe (EU)</option>
                  <option value="Global">Global</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Email Digest Frequency
              </label>
              <select
                value={draft.emailFrequency}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    emailFrequency: e.target.value as DemoAccountInfo['emailFrequency'],
                  })
                }
                className="h-9 w-full rounded-xl border border-line bg-white px-3 text-xs outline-none focus:border-forge"
              >
                <option value="Instant">Instant</option>
                <option value="Daily Digest">Daily Digest</option>
                <option value="Weekly Digest">Weekly Digest</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-bg p-3">
              <div>
                <p className="text-xs font-semibold text-ink">
                  Product Release Emails (Demo)
                </p>
                <p className="text-xs text-slate-500">
                  Receive simulated changelog and developer ecosystem updates.
                </p>
              </div>
              <input
                type="checkbox"
                checked={draft.marketingOptIn}
                onChange={(e) =>
                  setDraft({ ...draft, marketingOptIn: e.target.checked })
                }
                className="h-4 w-4 accent-forge"
              />
            </label>
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            resetAccount()
            onFeedback('Account settings reset to demo defaults.')
          }}
          className="h-9 rounded-xl border-line text-xs"
        >
          <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
          Reset
        </Button>
        <Button
          type="submit"
          disabled={saving}
          className="h-9 rounded-xl bg-forge px-4 text-xs font-semibold text-on-primary hover:bg-forge-deep disabled:opacity-60"
        >
          <Save className="mr-1.5 h-3.5 w-3.5" />
          {saving ? 'Saving...' : 'Save Account Settings'}
        </Button>
      </div>
    </form>
  )
}
