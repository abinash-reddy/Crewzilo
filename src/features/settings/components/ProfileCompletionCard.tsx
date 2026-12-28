import { CheckCircle2, Circle } from 'lucide-react'
import type { DemoProfile } from '@/features/settings/types/settingsTypes'

interface ProfileCompletionCardProps {
  profile: DemoProfile
  publicProfileVisible: boolean
}

export function ProfileCompletionCard({
  profile,
  publicProfileVisible,
}: ProfileCompletionCardProps) {
  const basicFilled = [profile.fullName, profile.username, profile.email, profile.location].filter(
    (v) => v.trim().length > 0
  ).length
  const basicPct = Math.round((basicFilled / 4) * 100)

  const photoPct = profile.avatarUrl || profile.avatarPresetColor ? 100 : 0

  const linksFilled = [
    profile.bio,
    profile.websiteUrl,
    profile.linkedinUrl,
    profile.githubUrl,
  ].filter((v) => v.trim().length > 0).length
  const bioLinksPct = Math.round((linksFilled / 4) * 100)

  const skillsScore =
    (profile.skills.length >= 3 ? 50 : Math.round((profile.skills.length / 3) * 50)) +
    (profile.interests.length >= 3 ? 50 : Math.round((profile.interests.length / 3) * 50))

  const publicSetupPct =
    (publicProfileVisible ? 50 : 0) + (profile.title.trim().length > 0 ? 50 : 0)

  const overall = Math.round(
    (basicPct + photoPct + bioLinksPct + skillsScore + publicSetupPct) / 5
  )

  const rows = [
    { label: 'Basic Information', pct: basicPct },
    { label: 'Profile Photo', pct: photoPct },
    { label: 'Bio & Links', pct: bioLinksPct },
    { label: 'Skills & Interests', pct: skillsScore },
    { label: 'Public Profile Setup', pct: publicSetupPct },
  ]

  return (
    <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-base font-bold text-ink">
          Profile Completion
        </h3>
        <span className="font-display text-base font-bold text-forge">{overall}%</span>
      </div>

      <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-mint">
        <div
          className="h-full rounded-full bg-gradient-to-r from-forge to-forge-bright transition-all duration-300"
          style={{ width: `${overall}%` }}
        />
      </div>

      <div className="mt-4 space-y-2.5">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 text-slate-700">
              {row.pct === 100 ? (
                <CheckCircle2 className="h-4 w-4 text-forge-bright" />
              ) : (
                <Circle className="h-4 w-4 text-slate-300" />
              )}
              {row.label}
            </span>
            <span className="font-semibold text-ink">{row.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}
