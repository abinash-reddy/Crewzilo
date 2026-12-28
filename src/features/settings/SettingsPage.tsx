import { brand } from '@/config/brand'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useProfileSync } from '@/features/settings/useProfileSync'
import {
  AlertTriangle,
  BadgeCheck,
  Bell,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Crown,
  Database,
  Download,
  ExternalLink,
  Globe,
  Layers,
  Lock,
  MapPin,
  Monitor,
  Moon,
  Shield,
  SlidersHorizontal,
  Sun,
  Trash2,
  Users,
  UsersRound,
  X,
} from 'lucide-react'
import { DeveloperLayout } from '@/components/developer/DeveloperLayout'
import { Button } from '@/components/ui/button'
import { AccountSettingsForm } from '@/features/settings/components/AccountSettingsForm'
import { AccountStats } from '@/features/settings/components/AccountStats'
import { ApiKeyManager } from '@/features/settings/components/ApiKeyManager'
import { BillingPlanCard } from '@/features/settings/components/BillingPlanCard'
import { IntegrationsPanel } from '@/features/settings/components/IntegrationCard'
import { PasswordChangeModal } from '@/features/settings/components/PasswordChangeModal'
import { PreferencesPanel } from '@/features/settings/components/PreferencesPanel'
import { PrivacySettings } from '@/features/settings/components/PrivacySettings'
import { ProfileCompletionCard } from '@/features/settings/components/ProfileCompletionCard'
import { ProfileInformationForm } from '@/features/settings/components/ProfileInformationForm'
import { QuickActionsPanel } from '@/features/settings/components/QuickActionsPanel'
import { SecurityOverview } from '@/features/settings/components/SecurityOverview'
import { SettingsHeader } from '@/features/settings/components/SettingsHeader'
import { SettingsTabs } from '@/features/settings/components/SettingsTabs'
import { SkillsEditor } from '@/features/settings/components/SkillsEditor'
import {
  LANGUAGE_OPTIONS,
  TIMEZONE_OPTIONS,
  WORKSPACE_OPTIONS,
} from '@/features/settings/data/mockSettingsData'
import { useSettingsStore } from '@/features/settings/store/useSettingsStore'
import type {
  DemoProfile,
  DemoThemeMode,
  SettingsTabId,
} from '@/features/settings/types/settingsTypes'

const EMPTY_IDENTITY: Partial<DemoProfile> = {
  fullName: '',
  username: '',
  email: '',
  phone: '',
  title: '',
  bio: '',
  location: '',
  websiteUrl: '',
  skills: [],
  interests: [],
  categories: [],
}

export function SettingsPage() {
  const {
    profile,
    security,
    preferences,
    privacy,
    currentPlan,
    savePreferences,
    simulatePasswordChange,
    toggleTwoFactor,
  } = useSettingsStore()

  const [activeTab, setActiveTab] = useState<SettingsTabId>('profile')
  const [passwordModalOpen, setPasswordModalOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [feedback, setFeedbackState] = useState<{ message: string; ok: boolean } | null>(null)
  const setFeedback = (message: string | null, ok = true) =>
    setFeedbackState(message === null ? null : { message, ok })

  const sync = useProfileSync()
  // While a signed-in profile loads, fall back to an empty view rather than demo data.
  const profileDraft: DemoProfile = sync.draft ?? { ...profile, ...EMPTY_IDENTITY }

  useEffect(() => {
    if (!feedback) return
    // Messages carrying a link (dev verification preview) stay until dismissed.
    if (feedback.message.includes('http')) return
    const timer = window.setTimeout(() => setFeedbackState(null), feedback.ok ? 4500 : 8000)
    return () => window.clearTimeout(timer)
  }, [feedback])

  // Warn before leaving with unsaved signed-in profile edits.
  useEffect(() => {
    if (!sync.dirty || !sync.isLive) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [sync.dirty, sync.isLive])

  const isDarkPreview = preferences.theme === 'dark'

  const handleSave = async (override?: DemoProfile) => {
    const result = await sync.save(override)
    setFeedback(result.message, result.ok)
  }

  const initials = profileDraft.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? '')
    .join('')

  return (
    <DeveloperLayout>
      <div
        className={`space-y-6 rounded-3xl transition-colors ${
          isDarkPreview ? 'bg-slate-950/95 p-4 text-slate-100 sm:p-5' : ''
        } ${preferences.accessibility.compactLayout ? 'space-y-4' : ''} ${
          preferences.accessibility.increasedContrast ? 'contrast-125' : ''
        }`}
      >
        <SettingsHeader
          darkMode={isDarkPreview}
          onPreviewProfile={() => setPreviewOpen(true)}
          onSavePrimary={() => void handleSave()}
        />

        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2 text-xs ${
            sync.loadError
              ? 'border-red-200 bg-red-50 text-red-700'
              : sync.isLive
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-line bg-white text-slate-500'
          }`}
        >
          <span>
            {sync.loading
              ? 'Loading your profile from your account...'
              : sync.loadError
                ? `Could not load your profile: ${sync.loadError}`
                : sync.isLive
                  ? sync.saving
                    ? 'Saving to your account...'
                    : sync.dirty
                      ? 'You have unsaved profile changes.'
                      : 'Profile is synced with your account.'
                  : 'Not signed in: profile changes are saved on this device only.'}
            {sync.isLive &&
              ' Preferences, privacy, security, billing, API keys and integrations below are demo settings and are not saved to your account.'}
          </span>
          {sync.loadError && (
            <button type="button" onClick={sync.retry} className="font-semibold hover:underline">
              Retry
            </button>
          )}
        </div>

        {sync.remoteChanged && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">
            Your profile changed elsewhere while you were editing. Your unsaved edits were kept;
            saving will overwrite only the fields you changed.
          </div>
        )}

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
            <button type="button" onClick={() => setFeedback(null)} className="hover:underline">
              Dismiss
            </button>
          </div>
        )}

        <AccountStats />

        <SettingsTabs activeTab={activeTab} onTabChange={setActiveTab} />

        {/* TAB 1: PROFILE */}
        {activeTab === 'profile' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <div className="xl:col-span-5">
                <ProfileInformationForm
                  draft={profileDraft}
                  onChange={sync.setDraft}
                  disabled={sync.draft === null || sync.saving}
                  saving={sync.saving}
                  live={sync.isLive}
                  onSave={(next) => void handleSave(next)}
                  onReset={() => {
                    const result = sync.discardChanges()
                    setFeedback(result.message, result.ok)
                  }}
                  onPreview={() => setPreviewOpen(true)}
                  onFeedback={setFeedback}
                />
              </div>

              <div className="space-y-6 xl:col-span-4">
                <ProfileCompletionCard
                  profile={profileDraft}
                  publicProfileVisible={privacy.publicProfileVisible}
                />

                <SkillsEditor
                  skills={profileDraft.skills}
                  interests={profileDraft.interests}
                  categories={profileDraft.categories}
                  onChange={(next) => {
                    if (sync.draft === null) return
                    const updated = { ...profileDraft, ...next }
                    sync.setDraft(updated)
                    // Signed out keeps the original instant local save; signed in
                    // changes join the draft and are saved with "Save Changes".
                    if (!sync.isSignedIn) void sync.save(updated)
                  }}
                />
              </div>

              <div className="space-y-6 xl:col-span-3">
                <QuickActionsPanel
                  twoFactorEnabled={security.twoFactorEnabled}
                  onNavigateTab={setActiveTab}
                  onOpenPasswordModal={() => setPasswordModalOpen(true)}
                />

                {/* Quick Platform Preferences Card */}
                <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <SlidersHorizontal className="h-4 w-4 text-forge" />
                      <h3 className="font-display text-base font-bold text-ink">
                        Platform Preferences
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('preferences')}
                      className="text-xs font-semibold text-forge hover:underline"
                    >
                      Edit
                    </button>
                  </div>

                  <div className="mt-4 space-y-3 text-xs">
                    <div>
                      <p className="mb-1.5 font-semibold text-slate-600">Theme</p>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'light', label: 'Light', icon: Sun },
                            { id: 'dark', label: 'Dark', icon: Moon },
                            { id: 'system', label: 'System', icon: Monitor },
                          ] as { id: DemoThemeMode; label: string; icon: typeof Sun }[]
                        ).map((opt) => {
                          const Icon = opt.icon
                          const active = preferences.theme === opt.id
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                savePreferences({ ...preferences, theme: opt.id })
                                setFeedback(`Switched demo theme to ${opt.label}.`)
                              }}
                              className={`flex items-center justify-center gap-1 rounded-lg border py-1.5 text-xs font-semibold ${
                                active
                                  ? 'border-forge bg-mint text-forge'
                                  : 'border-line bg-bg text-slate-600'
                              }`}
                            >
                              <Icon className="h-3 w-3" />
                              {opt.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <div>
                      <p className="mb-1 font-semibold text-slate-600">Language</p>
                      <select
                        value={preferences.language}
                        onChange={(e) => {
                          savePreferences({ ...preferences, language: e.target.value })
                          setFeedback('Updated demo language preference.')
                        }}
                        className="h-8 w-full rounded-lg border border-line bg-white px-2.5 text-xs outline-none focus:border-forge"
                      >
                        {LANGUAGE_OPTIONS.map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <p className="mb-1 font-semibold text-slate-600">Timezone</p>
                      <select
                        value={preferences.timezone}
                        onChange={(e) => {
                          savePreferences({ ...preferences, timezone: e.target.value })
                          setFeedback('Updated demo timezone preference.')
                        }}
                        className="h-8 w-full rounded-lg border border-line bg-white px-2.5 text-xs outline-none focus:border-forge"
                      >
                        {TIMEZONE_OPTIONS.map((tz) => (
                          <option key={tz} value={tz}>
                            {tz}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <p className="mb-1 font-semibold text-slate-600">Default Workspace</p>
                      <select
                        value={preferences.defaultWorkspace}
                        onChange={(e) => {
                          savePreferences({
                            ...preferences,
                            defaultWorkspace: e.target.value,
                          })
                          setFeedback('Updated default workspace preference.')
                        }}
                        className="h-8 w-full rounded-lg border border-line bg-white px-2.5 text-xs outline-none focus:border-forge"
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
              </div>
            </div>

            {/* Bottom 3 Summary Cards */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Account Security Summary */}
              <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-forge" />
                    <h3 className="font-display text-base font-bold text-ink">
                      Account Security
                    </h3>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-forge-bright">
                    {security.twoFactorEnabled ? 'Strong' : 'Standard'}
                  </span>
                </div>

                <div className="mt-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between rounded-xl border border-line bg-bg p-3">
                    <div>
                      <p className="font-semibold text-ink">Password</p>
                      <p className="text-xs text-slate-500">
                        {security.lastPasswordChangeLabel}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setPasswordModalOpen(true)}
                      className="h-8 rounded-lg border-line text-xs"
                    >
                      Change
                    </Button>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-line bg-bg p-3">
                    <div>
                      <p className="font-semibold text-ink">
                        Two-Factor Auth (Demo)
                      </p>
                      <p className="text-xs text-slate-500">
                        {security.twoFactorEnabled ? 'Enabled' : 'Disabled'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        toggleTwoFactor()
                        setFeedback('Toggled demo 2FA status.')
                      }}
                      className={`h-6 w-11 rounded-full p-0.5 transition-colors ${
                        security.twoFactorEnabled ? 'bg-forge-bright' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                          security.twoFactorEnabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-line bg-bg p-3">
                    <div>
                      <p className="font-semibold text-ink">Login Sessions</p>
                      <p className="text-xs text-slate-500">
                        {security.sessions.length} active demo sessions
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setActiveTab('security')}
                      className="h-8 rounded-lg border-line text-xs"
                    >
                      Manage
                    </Button>
                  </div>
                </div>
              </div>

              {/* Current Plan & Billing Summary */}
              <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-forge" />
                    <h3 className="font-display text-base font-bold text-ink">
                      Current Plan & Billing
                    </h3>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-forge-bright">
                    Active (Demo)
                  </span>
                </div>

                <div className="mt-4 rounded-xl border border-line bg-[#FAF9FF] p-4">
                  <div className="flex items-center gap-2">
                    <Crown className="h-4 w-4 text-amber-500" />
                    <p className="font-display text-base font-bold text-ink capitalize">
                      {currentPlan} Plan
                    </p>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-forge">
                    50 ADA / month (Demo) · Renews Apr 10, 2026
                  </p>
                  <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                    <li>• Up to 50K executions/month</li>
                    <li>• C402 payments & monetization</li>
                    <li>• Priority support & advanced analytics</li>
                  </ul>
                  <div className="mt-4 flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setActiveTab('billing')}
                      className="h-8 flex-1 rounded-lg border-line bg-white text-xs"
                    >
                      Manage Plan
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setActiveTab('billing')}
                      className="h-8 flex-1 rounded-lg bg-forge text-xs text-on-primary hover:bg-forge-deep"
                    >
                      View Billing
                    </Button>
                  </div>
                </div>
              </div>

              {/* Data & Privacy Summary */}
              <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-forge" />
                  <h3 className="font-display text-base font-bold text-ink">
                    Data & Privacy
                  </h3>
                </div>

                <div className="mt-4 divide-y divide-line text-xs">
                  <button
                    type="button"
                    onClick={() => setActiveTab('privacy')}
                    className="flex w-full items-center justify-between py-3 text-left hover:text-forge"
                  >
                    <span className="flex items-center gap-2.5">
                      <Download className="h-4 w-4 text-forge" />
                      <span>
                        <strong className="block font-semibold text-ink">
                          Data Export
                        </strong>
                        <span className="text-xs text-slate-500">
                          Download demo JSON snapshot
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('privacy')}
                    className="flex w-full items-center justify-between py-3 text-left hover:text-forge"
                  >
                    <span className="flex items-center gap-2.5">
                      <Lock className="h-4 w-4 text-forge-bright" />
                      <span>
                        <strong className="block font-semibold text-ink">
                          Privacy Settings
                        </strong>
                        <span className="text-xs text-slate-500">
                          Control profile & activity visibility
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('privacy')}
                    className="flex w-full items-center justify-between py-3 text-left hover:text-red-600"
                  >
                    <span className="flex items-center gap-2.5">
                      <Trash2 className="h-4 w-4 text-red-500" />
                      <span>
                        <strong className="block font-semibold text-ink">
                          Account Deletion (Demo)
                        </strong>
                        <span className="text-xs text-slate-500">
                          Simulated deletion & deactivation preview
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </button>
                </div>
              </div>
            </div>

            {/* Connected Ecosystem Links */}
            <div className="rounded-2xl border border-line bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="font-semibold text-slate-600">
                  Connected {brand.name} Portals:
                </span>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'My Agents', to: '/dev/agents', icon: Layers },
                    { label: 'Team Management', to: '/app/teams', icon: UsersRound },
                    { label: 'User Management', to: '/dev/customers', icon: Users },
                    { label: 'Notifications', to: '/app/notifications', icon: Bell },
                  ].map((item) => {
                    const Icon = item.icon
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-bg px-3 py-1.5 font-medium text-ink hover:border-forge/40 hover:text-forge"
                      >
                        <Icon className="h-3.5 w-3.5 text-forge" />
                        {item.label}
                        <ExternalLink className="h-3 w-3 text-slate-400" />
                      </Link>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'account' && (
          <AccountSettingsForm
            onFeedback={setFeedback}
            liveIdentity={
              sync.isLive && sync.draft
                ? {
                    username: sync.draft.username,
                    email: sync.draft.email,
                    phone: sync.draft.phone,
                  }
                : undefined
            }
            onSaveIdentity={async (identity) => {
              if (!sync.draft) return { ok: false, message: 'Profile is still loading.' }
              return sync.save({ ...sync.draft, ...identity })
            }}
          />
        )}

        {activeTab === 'security' && (
          <SecurityOverview
            onOpenPasswordModal={() => setPasswordModalOpen(true)}
            onFeedback={setFeedback}
          />
        )}

        {activeTab === 'preferences' && <PreferencesPanel onFeedback={setFeedback} />}

        {activeTab === 'integrations' && <IntegrationsPanel onFeedback={setFeedback} />}

        {activeTab === 'billing' && <BillingPlanCard onFeedback={setFeedback} />}

        {activeTab === 'api' && <ApiKeyManager onFeedback={setFeedback} />}

        {activeTab === 'privacy' && <PrivacySettings onFeedback={setFeedback} />}
      </div>

      <PasswordChangeModal
        open={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        onSimulatedSuccess={() => {
          simulatePasswordChange()
          setFeedback(
            'Password change is a demo: no password was changed. Use "Forgot password" on the sign-in page to reset a real password.',
            false
          )
        }}
      />

      {/* Public Profile Preview Modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-line bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 className="font-display text-base font-bold text-ink">
                Public Profile Preview (Demo)
              </h3>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex items-center gap-4">
              <div
                className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${profileDraft.avatarPresetColor} font-display text-xl font-bold text-white`}
              >
                {initials || 'AF'}
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="font-display text-lg font-bold text-ink">
                    {profileDraft.fullName}
                  </p>
                  <BadgeCheck className="h-4 w-4 text-forge" />
                </div>
                <p className="text-xs text-slate-600">@{profileDraft.username}</p>
                <p className="mt-0.5 text-xs text-slate-500">{profileDraft.title}</p>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-600">
              {profileDraft.bio}
            </p>

            <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {profileDraft.location}
              </span>
              {profileDraft.websiteUrl && (
                <span className="inline-flex items-center gap-1 text-forge">
                  <Globe className="h-3.5 w-3.5" />
                  {profileDraft.websiteUrl}
                </span>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {profileDraft.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-lg bg-mint/70 px-2.5 py-1 text-xs font-medium text-forge-deep"
                >
                  {skill}
                </span>
              ))}
            </div>

            <div className="mt-5 flex justify-end">
              <Button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="h-9 rounded-xl bg-forge px-4 text-xs text-on-primary hover:bg-forge-deep"
              >
                Close Preview
              </Button>
            </div>
          </div>
        </div>
      )}
    </DeveloperLayout>
  )
}
