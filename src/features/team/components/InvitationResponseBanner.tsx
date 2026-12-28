import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/features/auth/api/authorizedRequest'
import { teamsApi } from '@/features/auth/api/userTeamWorkspaceApi'
import { useAuthStore } from '@/features/auth/store/useAuthStore'
import { useTeamStore } from '@/features/team/store/useTeamStore'

interface InvitationResponseBannerProps {
  onResult: (message: string, ok: boolean) => void
}

/**
 * Handles invitation links (`?invitationId=…&token=…`). The token only ever
 * travels in the POST body; it is removed from the URL once used or dismissed.
 */
export function InvitationResponseBanner({ onResult }: InvitationResponseBannerProps) {
  const [params, setParams] = useSearchParams()
  const invitationId = params.get('invitationId')
  const token = params.get('token')
  const email = useAuthStore((s) => s.user?.email)
  const emailVerified = useAuthStore((s) => s.user?.emailVerified ?? false)
  const selectTeam = useTeamStore((s) => s.selectTeam)
  const [busy, setBusy] = useState<'accept' | 'reject' | null>(null)

  if (!invitationId || !token) return null

  const clearParams = () => {
    const next = new URLSearchParams(params)
    next.delete('invitationId')
    next.delete('token')
    setParams(next, { replace: true })
  }

  const respond = async (action: 'accept' | 'reject') => {
    setBusy(action)
    try {
      if (action === 'accept') {
        const result = await teamsApi.acceptInvitation(invitationId, token)
        clearParams()
        await selectTeam(result.teamId)
        onResult(`You joined the team as ${result.role}.`, true)
      } else {
        await teamsApi.rejectInvitation(invitationId, token)
        clearParams()
        onResult('Invitation declined.', true)
      }
    } catch (err) {
      const code = err instanceof ApiError ? err.code : undefined
      const message =
        code === 'INVITATION_EMAIL_MISMATCH'
          ? `This invitation was sent to a different email address than the one you're signed in with (${email ?? 'unknown'}).`
          : err instanceof Error
            ? err.message
            : 'Could not respond to the invitation'
      // Consumed, expired or invalid links can't be retried: drop them from the URL.
      if (code && code !== 'EMAIL_NOT_VERIFIED' && code !== 'NETWORK_ERROR') clearParams()
      onResult(message, false)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-forge/30 bg-mint p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-forge">
          <MailCheck className="h-4 w-4" />
        </span>
        <div className="text-xs text-slate-600">
          <p className="text-sm font-semibold text-ink">You have a team invitation</p>
          <p>
            Signed in as <span className="font-medium">{email}</span>. Accepting adds you to the
            team with the role chosen by the inviter.
          </p>
          {!emailVerified && (
            <p className="mt-1 text-amber-700">
              Verify your email address first: invitations can only be accepted from a verified
              account.
            </p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={busy !== null}
          onClick={() => void respond('reject')}
          className="h-9 rounded-xl text-xs"
        >
          {busy === 'reject' ? 'Declining...' : 'Decline'}
        </Button>
        <Button
          type="button"
          disabled={busy !== null}
          onClick={() => void respond('accept')}
          className="h-9 rounded-xl bg-forge px-4 text-xs font-semibold text-on-primary"
        >
          {busy === 'accept' ? 'Joining...' : 'Accept invitation'}
        </Button>
      </div>
    </div>
  )
}
