// Settings profile sync: mapping, minimal patches and dirty detection.
import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { installBrowserGlobals, startVite } from './helpers.mjs'

let vite
let sync
let demoProfile

before(async () => {
  installBrowserGlobals()
  vite = await startVite()
  sync = await vite.ssrLoadModule('/src/features/settings/profileSync.ts')
  demoProfile = (await vite.ssrLoadModule('/src/features/settings/data/mockSettingsData.ts'))
    .INITIAL_DEMO_PROFILE
})

after(async () => {
  await vite.close()
})

const serverUser = {
  id: 'u1',
  email: 'ada@example.invalid',
  username: 'ada',
  accountStatus: 'active',
  emailVerified: true,
  fullName: 'Ada Lovelace',
  avatarUrl: null,
  bio: null,
  title: 'Engineer',
  location: null,
  phone: null,
  websiteUrl: 'https://ada.example.invalid',
  socialLinks: { github: 'https://github.com/ada' },
  skills: ['Math'],
  interests: [],
  categories: [],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

test('profileFromServer: server wins for backed fields, nulls become empty, local-only kept', () => {
  const p = sync.profileFromServer(serverUser, demoProfile)
  assert.equal(p.fullName, 'Ada Lovelace')
  assert.equal(p.email, 'ada@example.invalid')
  assert.equal(p.phone, '')
  assert.equal(p.bio, '')
  assert.equal(p.githubUrl, 'https://github.com/ada')
  assert.equal(p.linkedinUrl, '')
  assert.deepEqual(p.skills, ['Math'])
  assert.deepEqual(p.interests, [], 'empty server lists are not replaced by demo data')
  assert.equal(p.avatarPresetColor, demoProfile.avatarPresetColor)
})

test('buildProfilePatch: only changed, trimmed fields are sent', () => {
  const base = sync.profileFromServer(serverUser, demoProfile)
  assert.deepEqual(sync.buildProfilePatch(base, base), {})

  const draft = { ...base, title: '  Staff Engineer ', phone: '+1 555', skills: ['Math', 'Logic'] }
  assert.deepEqual(sync.buildProfilePatch(draft, base), {
    title: 'Staff Engineer',
    phone: '+1 555',
    skills: ['Math', 'Logic'],
  })
})

test('buildProfilePatch: clearing a field sends an empty string', () => {
  const base = sync.profileFromServer(serverUser, demoProfile)
  assert.deepEqual(sync.buildProfilePatch({ ...base, websiteUrl: '' }, base), { websiteUrl: '' })
})

test('buildProfilePatch: social links are sent as one record without empty entries', () => {
  const base = sync.profileFromServer(serverUser, demoProfile)
  const patch = sync.buildProfilePatch({ ...base, xUrl: 'https://x.com/ada', githubUrl: '' }, base)
  assert.deepEqual(patch, { socialLinks: { x: 'https://x.com/ada' } })
})

test('buildProfilePatch: non-URL avatars stay local, URLs are sent', () => {
  const base = sync.profileFromServer(serverUser, demoProfile)
  assert.deepEqual(sync.buildProfilePatch({ ...base, avatarUrl: 'data:image/png;base64,AAA' }, base), {})
  assert.deepEqual(
    sync.buildProfilePatch({ ...base, avatarUrl: 'https://cdn.example.invalid/a.png' }, base),
    { avatarUrl: 'https://cdn.example.invalid/a.png' }
  )
})

test('isProfileDirty: detects backed and browser-only edits, ignores identical copies', () => {
  const base = sync.profileFromServer(serverUser, demoProfile)
  assert.equal(sync.isProfileDirty({ ...base, skills: [...base.skills] }, base), false)
  assert.equal(sync.isProfileDirty({ ...base, bio: 'hi' }, base), true)
  assert.equal(sync.isProfileDirty({ ...base, avatarPresetColor: 'other' }, base), true)
})
