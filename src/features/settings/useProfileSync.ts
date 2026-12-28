import { useCallback, useEffect, useState } from 'react'
import { usersApi } from '@/features/auth/api/userTeamWorkspaceApi'
import { useAuthStore } from '@/features/auth/store/useAuthStore'
import {
  buildProfilePatch,
  isProfileDirty,
  profileFromServer,
} from '@/features/settings/profileSync'
import { useSettingsStore } from '@/features/settings/store/useSettingsStore'
import type { DemoProfile } from '@/features/settings/types/settingsTypes'

export interface ProfileSaveResult {
  ok: boolean
  message: string
}

/** Server profile + draft for one signed-in user. Never persisted to localStorage. */
interface LiveProfileState {
  userId: string
  server: DemoProfile
  draft: DemoProfile
  /** The server changed while the user had unsaved edits (edits were kept). */
  remoteChanged: boolean
}

/** Background re-sync on window focus, at most this often. */
const FOCUS_RESYNC_MS = 60_000

/**
 * Profile state for the Settings page.
 *
 * - Signed out: edits the local demo profile (localStorage), as before.
 * - Signed in: loads GET /users/me once per user (not per token refresh),
 *   re-syncs in the background on focus, and never overwrites unsaved edits.
 *   Saving sends only changed fields; success is reported only after the
 *   server confirms, and a failed save leaves the draft intact.
 */
export function useProfileSync() {
  const userId = useAuthStore((s) => s.user?.id ?? null)
  const isBootstrapping = useAuthStore((s) => s.isBootstrapping)
  const localProfile = useSettingsStore((s) => s.profile)
  const saveLocalProfile = useSettingsStore((s) => s.saveProfile)
  const resetLocalProfile = useSettingsStore((s) => s.resetProfile)

  // ---- local (signed-out) draft, following store changes unless dirty ----
  const [localDraft, setLocalDraft] = useState<DemoProfile>(localProfile)
  const [prevLocalProfile, setPrevLocalProfile] = useState<DemoProfile>(localProfile)
  if (prevLocalProfile !== localProfile) {
    setPrevLocalProfile(localProfile)
    if (!isProfileDirty(localDraft, prevLocalProfile)) setLocalDraft(localProfile)
  }

  // ---- live (signed-in) state, keyed by user so stale data is never shown ----
  const [liveState, setLiveState] = useState<LiveProfileState | null>(null)
  const [loadError, setLoadError] = useState<{ userId: string; message: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [syncNonce, setSyncNonce] = useState(0)
  const [lastSyncedAt, setLastSyncedAt] = useState(0)

  const live = userId && liveState?.userId === userId ? liveState : null
  const isSignedIn = userId !== null

  useEffect(() => {
    if (isBootstrapping || !userId) return
    let cancelled = false
    usersApi
      .getMe()
      .then(({ user }) => {
        if (cancelled) return
        setLiveState((prev) => {
          const same = prev?.userId === userId ? prev : null
          const mapped = profileFromServer(
            user,
            same?.draft ?? useSettingsStore.getState().profile
          )
          const hasEdits = same ? isProfileDirty(same.draft, same.server) : false
          return {
            userId,
            server: mapped,
            draft: hasEdits && same ? same.draft : mapped,
            remoteChanged: hasEdits && same ? isProfileDirty(same.server, mapped) : false,
          }
        })
        setLoadError(null)
        setLastSyncedAt(Date.now())
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setLoadError({
          userId,
          message: err instanceof Error ? err.message : 'Could not load your profile',
        })
      })
    return () => {
      cancelled = true
    }
  }, [userId, isBootstrapping, syncNonce])

  // Background re-sync when the tab regains focus.
  useEffect(() => {
    if (!userId) return
    const onFocus = () => {
      if (Date.now() - lastSyncedAt > FOCUS_RESYNC_MS) setSyncNonce((n) => n + 1)
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [userId, lastSyncedAt])

  const draft = isSignedIn ? (live?.draft ?? null) : localDraft
  const base = isSignedIn ? (live?.server ?? null) : localProfile
  const dirty = draft && base ? isProfileDirty(draft, base) : false
  const currentLoadError = loadError && loadError.userId === userId ? loadError.message : null
  const loading = isSignedIn && !isBootstrapping && !live && !currentLoadError

  const setDraft = useCallback(
    (next: DemoProfile) => {
      if (!userId) {
        setLocalDraft(next)
        return
      }
      setLiveState((prev) => (prev && prev.userId === userId ? { ...prev, draft: next } : prev))
    },
    [userId]
  )

  const save = useCallback(
    async (override?: DemoProfile): Promise<ProfileSaveResult> => {
      if (!userId) {
        const next = override ?? localDraft
        saveLocalProfile(next)
        setLocalDraft(next)
        return {
          ok: true,
          message: 'Profile saved on this device. Sign in to save it to your account.',
        }
      }
      if (!live) {
        return { ok: false, message: 'Your profile is still loading. Try again in a moment.' }
      }
      const toSave = override ?? live.draft
      const patch = buildProfilePatch(toSave, live.server)
      if (Object.keys(patch).length === 0) {
        setDraft(toSave)
        return { ok: true, message: 'No profile changes to save.' }
      }

      setSaving(true)
      try {
        const { user, emailVerification } = await usersApi.updateMe(patch)
        const saved = profileFromServer(user, toSave)
        setLiveState((prev) => {
          if (!prev || prev.userId !== userId) return prev
          // Keep edits typed while the request was in flight.
          const editedDuringSave = isProfileDirty(prev.draft, toSave)
          return {
            ...prev,
            server: saved,
            draft: editedDuringSave ? prev.draft : saved,
            remoteChanged: false,
          }
        })
        useAuthStore.setState((s) =>
          s.user && s.user.id === user.id
            ? {
                user: {
                  ...s.user,
                  fullName: user.fullName,
                  username: user.username,
                  email: user.email,
                  emailVerified: user.emailVerified,
                  title: user.title,
                },
              }
            : s
        )
        return {
          ok: true,
          message: !emailVerification
            ? 'Profile saved to your account.'
            : emailVerification.devMailPreview
              ? `Profile saved. Your email changed and must be verified. No mail provider is configured, so no email was sent. Dev verification link: ${typeof window !== 'undefined' ? window.location.origin : ''}${emailVerification.devMailPreview.previewPath}`
              : 'Profile saved. Your email changed: verify the new address using the link sent to it.',
        }
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Could not save your profile',
        }
      } finally {
        setSaving(false)
      }
    },
    [userId, live, localDraft, saveLocalProfile, setDraft]
  )

  const discardChanges = useCallback((): ProfileSaveResult => {
    if (!userId) {
      resetLocalProfile()
      setLocalDraft(useSettingsStore.getState().profile)
      return { ok: true, message: 'Profile reset to demo defaults on this device.' }
    }
    if (!live) return { ok: false, message: 'Nothing to reset yet.' }
    setLiveState({ ...live, draft: live.server, remoteChanged: false })
    return { ok: true, message: 'Discarded unsaved changes.' }
  }, [userId, live, resetLocalProfile])

  const retry = useCallback(() => {
    setLoadError(null)
    setSyncNonce((n) => n + 1)
  }, [])

  return {
    /** null only while a signed-in profile is loading or failed to load. */
    draft,
    setDraft,
    save,
    discardChanges,
    retry,
    isSignedIn,
    isLive: live !== null,
    loading,
    saving,
    dirty,
    loadError: currentLoadError,
    remoteChanged: live?.remoteChanged ?? false,
  }
}
