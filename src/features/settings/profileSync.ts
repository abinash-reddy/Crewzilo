/**
 * Pure helpers for syncing the Settings profile with PATCH/GET /users/me.
 * No React, no I/O: unit-tested in tests/frontend/profileSync.test.mjs.
 */
import type { BackendUserProfile, UpdateMeInput } from '@/features/auth/api/userTeamWorkspaceApi'
import type { DemoProfile } from '@/features/settings/types/settingsTypes'

/** UI social-link fields and their key in the backend `socialLinks` record. */
export const SOCIAL_LINK_KEYS = {
  linkedinUrl: 'linkedin',
  githubUrl: 'github',
  xUrl: 'x',
  otherSocialUrl: 'other',
} as const satisfies Partial<Record<keyof DemoProfile, string>>

/** Profile fields stored by the backend (everything else is browser-only). */
export const SERVER_TEXT_FIELDS = [
  'fullName',
  'username',
  'email',
  'phone',
  'title',
  'bio',
  'location',
  'websiteUrl',
] as const satisfies readonly (keyof DemoProfile & keyof UpdateMeInput)[]

export const SERVER_LIST_FIELDS = ['skills', 'interests', 'categories'] as const

const isHttpUrl = (value: string) => /^https?:\/\//i.test(value.trim())

/**
 * Builds the UI profile from the server record. Server values win for every
 * backed field; browser-only fields (avatar colour) come from `local`.
 */
export function profileFromServer(user: BackendUserProfile, local: DemoProfile): DemoProfile {
  const social = user.socialLinks ?? {}
  return {
    ...local,
    fullName: user.fullName ?? '',
    username: user.username ?? '',
    email: user.email ?? '',
    phone: user.phone ?? '',
    title: user.title ?? '',
    bio: user.bio ?? '',
    location: user.location ?? '',
    websiteUrl: user.websiteUrl ?? '',
    avatarUrl: user.avatarUrl ?? '',
    linkedinUrl: social[SOCIAL_LINK_KEYS.linkedinUrl] ?? '',
    githubUrl: social[SOCIAL_LINK_KEYS.githubUrl] ?? '',
    xUrl: social[SOCIAL_LINK_KEYS.xUrl] ?? '',
    otherSocialUrl: social[SOCIAL_LINK_KEYS.otherSocialUrl] ?? '',
    skills: [...(user.skills ?? [])],
    interests: [...(user.interests ?? [])],
    categories: [...(user.categories ?? [])],
  }
}

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i])
}

function socialLinksOf(p: DemoProfile): Record<string, string> {
  const links: Record<string, string> = {}
  for (const [field, key] of Object.entries(SOCIAL_LINK_KEYS)) {
    const value = p[field as keyof typeof SOCIAL_LINK_KEYS].trim()
    if (value) links[key] = value
  }
  return links
}

/**
 * Minimal PATCH body: only backed fields that differ from `base` (the last
 * server state). Empty object means nothing to save.
 */
export function buildProfilePatch(draft: DemoProfile, base: DemoProfile): UpdateMeInput {
  const patch: UpdateMeInput = {}
  for (const field of SERVER_TEXT_FIELDS) {
    const next = draft[field].trim()
    if (next !== base[field].trim()) patch[field] = next
  }
  for (const field of SERVER_LIST_FIELDS) {
    if (!sameList(draft[field], base[field])) patch[field] = [...draft[field]]
  }
  const nextLinks = socialLinksOf(draft)
  const baseLinks = socialLinksOf(base)
  if (JSON.stringify(nextLinks) !== JSON.stringify(baseLinks)) patch.socialLinks = nextLinks
  // Only real URLs are sent; data/preset avatars stay in the browser.
  if (draft.avatarUrl !== base.avatarUrl && (draft.avatarUrl === '' || isHttpUrl(draft.avatarUrl))) {
    patch.avatarUrl = draft.avatarUrl.trim()
  }
  return patch
}

/** True when the draft has unsaved edits relative to `base`. */
export function isProfileDirty(draft: DemoProfile, base: DemoProfile): boolean {
  if (Object.keys(buildProfilePatch(draft, base)).length > 0) return true
  return draft.avatarPresetColor !== base.avatarPresetColor || draft.avatarUrl !== base.avatarUrl
}
