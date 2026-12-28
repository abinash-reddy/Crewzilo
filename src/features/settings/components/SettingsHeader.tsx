import { PageHero } from '@/components/ui/PageHero'
import { Check, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface SettingsHeaderProps {
  onPreviewProfile: () => void
  onSavePrimary: () => void
  darkMode?: boolean
}

export function SettingsHeader({
  onPreviewProfile,
  onSavePrimary,
}: SettingsHeaderProps) {
  return (
    <PageHero
      art="settings"
      title="Settings"
      description="Your profile, security, preferences and connected services."
    >
            <Button
              type="button"
              variant="outline"
              onClick={onPreviewProfile}
              className="h-10 rounded-xl border-line bg-white px-4 text-xs font-semibold text-ink hover:border-forge/40 hover:text-forge"
            >
              <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
              View Public Profile
            </Button>
            <Button
              type="button"
              onClick={onSavePrimary}
              className="h-10 rounded-xl bg-gradient-to-r from-forge to-forge-deep px-4 text-xs font-semibold text-on-primary shadow-sm shadow-forge/25 hover:opacity-95"
            >
              <Check className="mr-1.5 h-3.5 w-3.5" />
              Save Changes
            </Button>
    </PageHero>
  )
}
