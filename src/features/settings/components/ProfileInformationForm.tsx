import { useState } from 'react'
import {
  BadgeCheck,
  Camera,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  MapPin,
  RotateCcw,
  Save,
  User,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { DemoProfile } from '@/features/settings/types/settingsTypes'

interface ProfileInformationFormProps {
  draft: DemoProfile
  onChange: (next: DemoProfile) => void
  onSave: (next: DemoProfile) => void
  onReset: () => void
  onPreview: () => void
  onFeedback: (msg: string) => void
  /** Inputs are read-only (profile loading or saving). */
  disabled?: boolean
  saving?: boolean
  /** Signed in: saves go to the account, so server validation rules apply. */
  live?: boolean
}

const USERNAME_RE = /^[a-zA-Z0-9._-]{3,40}$/

const AVATAR_PRESETS = [
  'from-forge to-forge-bright',
  'from-forge to-forge-deep',
  'from-forge-bright to-[#0EA5E9]',
  'from-[#C4506F] to-forge',
]

function isValidUrlOrEmpty(val: string) {
  if (!val.trim()) return true
  try {
    const u = new URL(val.trim())
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

export function ProfileInformationForm({
  draft,
  onChange,
  onSave,
  onReset,
  onPreview,
  onFeedback,
  disabled = false,
  saving = false,
  live = false,
}: ProfileInformationFormProps) {
  const [errors, setErrors] = useState<Record<string, string>>({})

  const initials = draft.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? '')
    .join('')

  const validateAndSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (draft.fullName.trim().length < 2) nextErrors.fullName = 'Full name needs at least 2 characters.'
    if (!draft.username.trim()) {
      nextErrors.username = 'Username is required.'
    } else if (live && !USERNAME_RE.test(draft.username.trim())) {
      nextErrors.username = 'Use 3-40 letters, numbers, dots, dashes or underscores.'
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      nextErrors.email = 'Enter a valid email address.'
    }
    if (!isValidUrlOrEmpty(draft.websiteUrl)) {
      nextErrors.websiteUrl = 'Enter a valid URL starting with https:// or http://'
    }
    if (!isValidUrlOrEmpty(draft.linkedinUrl)) {
      nextErrors.linkedinUrl = 'Enter a valid LinkedIn URL.'
    }
    if (!isValidUrlOrEmpty(draft.githubUrl)) {
      nextErrors.githubUrl = 'Enter a valid GitHub URL.'
    }
    if (!isValidUrlOrEmpty(draft.xUrl)) {
      nextErrors.xUrl = 'Enter a valid X profile URL.'
    }
    if (!isValidUrlOrEmpty(draft.otherSocialUrl)) {
      nextErrors.otherSocialUrl = 'Enter a valid social URL.'
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    // The parent reports success or failure once the save actually completes.
    onSave(draft)
  }

  const handleCycleAvatar = () => {
    const idx = AVATAR_PRESETS.indexOf(draft.avatarPresetColor)
    const nextColor = AVATAR_PRESETS[(idx + 1) % AVATAR_PRESETS.length]
    onChange({ ...draft, avatarPresetColor: nextColor })
    onFeedback('Updated demo avatar style placeholder.')
  }

  const handleCopyPublicUrl = async () => {
    const demoUrl = `https://agentforge.example.invalid/u/${draft.username || 'developer'}`
    try {
      await navigator.clipboard.writeText(demoUrl)
    } catch {
      // Ignore clipboard failures
    }
    onFeedback(`Copied demo public profile URL: ${demoUrl}`)
  }

  return (
    <form
      onSubmit={validateAndSubmit}
      className="rounded-2xl border border-line bg-white p-5 shadow-xs"
    >
      <fieldset disabled={disabled} aria-busy={saving} className="contents">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-forge" />
          <h2 className="font-display text-base font-bold text-ink">
            Profile Information
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyPublicUrl}
            className="inline-flex items-center gap-1 rounded-lg border border-line bg-bg px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-forge/40 hover:text-forge"
          >
            <Copy className="h-3 w-3" />
            Copy Profile URL
          </button>
          <button
            type="button"
            onClick={onPreview}
            className="inline-flex items-center gap-1 rounded-lg border border-line bg-bg px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-forge/40 hover:text-forge"
          >
            <ExternalLink className="h-3 w-3" />
            Preview
          </button>
        </div>
      </div>

      {/* Avatar & Header Summary */}
      <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-line bg-bg p-4">
        <div className="relative">
          <div
            className={`flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br ${draft.avatarPresetColor} font-display text-xl font-bold text-white shadow-sm`}
          >
            {initials || 'AF'}
          </div>
          <button
            type="button"
            onClick={handleCycleAvatar}
            title="Change demo avatar style"
            className="absolute -right-1 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full border border-white bg-forge text-on-primary shadow-xs hover:bg-forge-deep"
          >
            <Camera className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="font-display text-base font-bold text-ink">
              {draft.fullName || 'Unnamed Developer'}
            </p>
            <BadgeCheck className="h-4 w-4 text-forge" />
          </div>
          <p className="mt-0.5 text-xs text-slate-600">{draft.title}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {draft.location || 'Location not set'}
            </span>
            <span className="rounded-full bg-mint px-2 py-0.5 text-xs font-semibold text-forge">
              Developer (Demo)
            </span>
          </div>
        </div>
      </div>

      {/* Form Fields */}
      <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink">
            Full Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={draft.fullName}
            onChange={(e) => onChange({ ...draft, fullName: e.target.value })}
            className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-forge"
          />
          {errors.fullName && (
            <p className="mt-1 text-xs text-red-600">{errors.fullName}</p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink">
            Username <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={draft.username}
            onChange={(e) => onChange({ ...draft, username: e.target.value })}
            className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-forge"
          />
          {errors.username && (
            <p className="mt-1 text-xs text-red-600">{errors.username}</p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink">
            Email Address (Demo) <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            value={draft.email}
            onChange={(e) => onChange({ ...draft, email: e.target.value })}
            className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-forge"
          />
          {errors.email && (
            <p className="mt-1 text-xs text-red-600">{errors.email}</p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink">
            Phone (Optional)
          </label>
          <input
            type="text"
            value={draft.phone}
            onChange={(e) => onChange({ ...draft, phone: e.target.value })}
            className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-forge"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-ink">
            Professional Title
          </label>
          <input
            type="text"
            value={draft.title}
            onChange={(e) => onChange({ ...draft, title: e.target.value })}
            className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-forge"
          />
        </div>

        <div className="sm:col-span-2">
          <div className="mb-1 flex items-center justify-between">
            <label className="text-xs font-semibold text-ink">Bio</label>
            <span className="text-xs text-slate-400">
              {draft.bio.length} / 160
            </span>
          </div>
          <textarea
            rows={3}
            maxLength={160}
            value={draft.bio}
            onChange={(e) => onChange({ ...draft, bio: e.target.value })}
            className="w-full rounded-xl border border-line p-3 text-xs leading-relaxed outline-none focus:border-forge"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink">
            Location
          </label>
          <input
            type="text"
            value={draft.location}
            onChange={(e) => onChange({ ...draft, location: e.target.value })}
            className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-forge"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink">
            Website / Portfolio
          </label>
          <div className="relative">
            <Globe className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="url"
              value={draft.websiteUrl}
              onChange={(e) => onChange({ ...draft, websiteUrl: e.target.value })}
              className="h-9 w-full rounded-xl border border-line pr-3 pl-8 text-xs outline-none focus:border-forge"
            />
          </div>
          {errors.websiteUrl && (
            <p className="mt-1 text-xs text-red-600">{errors.websiteUrl}</p>
          )}
        </div>
      </div>

      {/* Social Links */}
      <div className="mt-4 border-t border-line pt-4">
        <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-ink">
          <Link2 className="h-3.5 w-3.5 text-forge" />
          Social Links (Demo Placeholders)
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <input
              type="url"
              value={draft.linkedinUrl}
              onChange={(e) => onChange({ ...draft, linkedinUrl: e.target.value })}
              placeholder="LinkedIn URL"
              className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-forge"
            />
            {errors.linkedinUrl && (
              <p className="mt-1 text-xs text-red-600">{errors.linkedinUrl}</p>
            )}
          </div>
          <div>
            <input
              type="url"
              value={draft.xUrl}
              onChange={(e) => onChange({ ...draft, xUrl: e.target.value })}
              placeholder="X Profile URL"
              className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-forge"
            />
            {errors.xUrl && (
              <p className="mt-1 text-xs text-red-600">{errors.xUrl}</p>
            )}
          </div>
          <div>
            <input
              type="url"
              value={draft.githubUrl}
              onChange={(e) => onChange({ ...draft, githubUrl: e.target.value })}
              placeholder="GitHub URL"
              className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-forge"
            />
            {errors.githubUrl && (
              <p className="mt-1 text-xs text-red-600">{errors.githubUrl}</p>
            )}
          </div>
          <div>
            <input
              type="url"
              value={draft.otherSocialUrl}
              onChange={(e) => onChange({ ...draft, otherSocialUrl: e.target.value })}
              placeholder="Other Social URL"
              className="h-9 w-full rounded-xl border border-line px-3 text-xs outline-none focus:border-forge"
            />
            {errors.otherSocialUrl && (
              <p className="mt-1 text-xs text-red-600">{errors.otherSocialUrl}</p>
            )}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setErrors({})
            onReset()
          }}
          className="h-9 rounded-xl border-line text-xs"
        >
          <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
          Reset
        </Button>
        <Button
          type="submit"
          disabled={disabled}
          className="h-9 rounded-xl bg-forge px-4 text-xs font-semibold text-on-primary hover:bg-forge-deep disabled:opacity-60"
        >
          <Save className="mr-1.5 h-3.5 w-3.5" />
          {saving ? 'Saving...' : 'Save Profile'}
        </Button>
      </div>
      </fieldset>
    </form>
  )
}
