// Team and User Management stores: live mapping, error handling, honest results.
import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { fail, installBrowserGlobals, mockFetch, ok, startVite } from './helpers.mjs'

let vite
let storage
let useTeamStore
let useUserManagementStore
let useAuthStore

const meta = (n) => ({ page: 1, limit: 100, total: n, totalPages: 1 })
const team = {
  id: 't1', name: 'Core', slug: 'core', description: 'd', ownerId: 'u-owner',
  memberCount: 2, workspaceCount: 1, myRole: 'Owner', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
}
const members = [
  { id: 'm-owner', teamId: 't1', userId: 'u-owner', fullName: 'Olive Owner', email: 'o@example.invalid', username: 'olive', role: 'Owner', membershipStatus: 'active', joinedAt: '2026-01-01T00:00:00Z', lastActiveAt: null },
  { id: 'm-dev', teamId: 't1', userId: 'u-dev', fullName: 'Dev Dana', email: 'd@example.invalid', username: 'dana', role: 'Developer', membershipStatus: 'suspended', joinedAt: '2026-01-02T00:00:00Z', lastActiveAt: null },
]
const workspace = {
  id: 'w1', teamId: 't1', name: 'Lab', slug: 'lab', description: null, ownerId: 'u-owner',
  memberCount: 1, agentCount: 0, workflowCount: 0, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
}
const invitation = {
  id: 'i1', teamId: 't1', invitedByUserId: 'u-owner', email: 'new@example.invalid', role: 'Viewer',
  workspaceId: 'w1', status: 'expired', message: null, expiresAt: '2026-01-01T00:00:00Z', acceptedAt: null, createdAt: '2026-01-01T00:00:00Z',
}

const teamRoutes = (overrides = {}) => ({
  'GET /teams': () => ok([team], { meta: meta(1) }),
  'GET /teams/t1/members': () => ok(members, { meta: meta(2) }),
  'GET /workspaces': () => ok([workspace], { meta: meta(1) }),
  'GET /teams/t1/invitations': () => ok({ invitations: [invitation] }),
  'GET /workspaces/w1/members': () =>
    ok({ members: [{ id: 'wm1', workspaceId: 'w1', userId: 'u-owner', fullName: 'Olive Owner', email: 'o@example.invalid', username: 'olive', role: 'Owner', membershipStatus: 'active', joinedAt: '2026-01-01T00:00:00Z' }] }),
  ...overrides,
})

before(async () => {
  storage = installBrowserGlobals()
  vite = await startVite()
  useAuthStore = (await vite.ssrLoadModule('/src/features/auth/store/useAuthStore.ts')).useAuthStore
  useTeamStore = (await vite.ssrLoadModule('/src/features/team/store/useTeamStore.ts')).useTeamStore
  useUserManagementStore = (await vite.ssrLoadModule('/src/features/users/store/useUserManagementStore.ts')).useUserManagementStore
  useAuthStore.setState({ accessToken: 'tok', isBootstrapping: false })
})

after(async () => {
  await vite.close()
})

test('team store maps live members, invitations and workspaces', async () => {
  mockFetch(teamRoutes())
  await useTeamStore.getState().loadLive()
  const s = useTeamStore.getState()
  assert.equal(s.mode, 'live')
  assert.equal(s.syncError, null)
  assert.equal(s.myRole, 'Owner')
  assert.deepEqual(s.members.map((m) => [m.name, m.role, m.status]), [
    ['Olive Owner', 'Owner', 'Active'],
    ['Dev Dana', 'Developer', 'Suspended'],
  ])
  assert.deepEqual(s.members[0].workspaces, ['Lab'])
  assert.equal(s.invitations[0].status, 'Expired')
  assert.equal(s.invitations[0].workspace, 'Lab')
  assert.equal(s.invitations[0].demoLink, '', 'invite tokens are never exposed in lists')
  assert.equal(s.workspaces[0].owner, 'Olive Owner')
  assert.equal(s.settings.teamName, 'Core')
})

test('team store surfaces server refusals instead of fake success', async () => {
  mockFetch(teamRoutes({
    'PATCH /teams/t1/members/m-owner': () =>
      fail(409, 'FINAL_OWNER_PROTECTED', 'Cannot downgrade or suspend the final Team Owner'),
  }))
  await useTeamStore.getState().loadLive()
  const res = await useTeamStore.getState().updateMember('m-owner', { role: 'Admin' })
  assert.equal(res.ok, false)
  assert.equal(res.message, 'Cannot downgrade or suspend the final Team Owner')
  assert.equal(useTeamStore.getState().members[0].role, 'Owner', 'state unchanged on failure')
})

test('team store sends lowercase status and reloads after success', async () => {
  const calls = mockFetch(teamRoutes({
    'PATCH /teams/t1/members/m-dev': ({ body }) => ok({ member: { ...members[1], ...body } }),
  }))
  await useTeamStore.getState().loadLive()
  const res = await useTeamStore.getState().updateMember('m-dev', { status: 'Active' })
  assert.equal(res.ok, true)
  const patch = calls.find((c) => c.method === 'PATCH')
  assert.equal(patch.body, JSON.stringify({ membershipStatus: 'active' }))
  assert.ok(calls.filter((c) => c.path === '/teams').length >= 2, 'reloaded from server')
})

test('team store refuses unsupported live actions honestly', async () => {
  mockFetch(teamRoutes())
  await useTeamStore.getState().loadLive()
  const s = useTeamStore.getState()
  assert.equal((await s.changeInvitationRole('i1', 'Admin')).ok, false)
  assert.equal((await s.toggleWorkspaceResource('w1', 'agent', 'X')).ok, false)
  assert.equal((await s.inviteMember({ name: 'x', email: 'x@example.invalid', role: 'Owner', workspace: 'Lab', message: '' })).ok, false)
  assert.equal((await s.updateMember('m-dev', { name: 'Renamed' })).ok, false)
})

test('team store never writes live data to demo localStorage', async () => {
  mockFetch(teamRoutes())
  storage.delete('agentforge_team_v1')
  await useTeamStore.getState().loadLive()
  await useTeamStore.getState().cancelInvitation('i1').catch(() => undefined)
  const persisted = storage.get('agentforge_team_v1') ?? ''
  assert.ok(!persisted.includes('Olive Owner'))
  assert.ok(!persisted.includes('o@example.invalid'))
})

test('team store keeps previous data and reports errors when sync fails', async () => {
  mockFetch({ 'GET /teams': () => fail(500, 'INTERNAL_SERVER_ERROR', 'boom') })
  await useTeamStore.getState().loadLive()
  assert.equal(useTeamStore.getState().syncError, 'boom')
  assert.equal(useTeamStore.getState().syncing, false)
})

test('user store loads the live directory with real team roles', async () => {
  mockFetch({
    'GET /users': () =>
      ok(
        [
          { id: 'u-owner', email: 'o@example.invalid', username: 'olive', accountStatus: 'active', fullName: 'Olive Owner', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' },
          { id: 'u-dev', email: 'd@example.invalid', username: 'dana', accountStatus: 'deactivated', fullName: 'Dev Dana', createdAt: '2026-01-02T00:00:00Z', updatedAt: '2026-01-02T00:00:00Z' },
        ],
        { meta: meta(2) }
      ),
    'GET /teams': () => ok([team], { meta: meta(1) }),
    'GET /teams/t1/members': () => ok(members, { meta: meta(2) }),
  })
  await useUserManagementStore.getState().loadLiveUsers()
  const s = useUserManagementStore.getState()
  assert.equal(s.mode, 'live')
  assert.equal(s.liveTotal, 2)
  assert.deepEqual(s.users.map((u) => [u.name, u.role, u.status, u.accountType]), [
    ['Olive Owner', 'Owner', 'Active', 'N/A'],
    ['Dev Dana', 'Developer', 'Inactive', 'N/A'],
  ])
})

test('user store falls back to labelled demo data on 403', async () => {
  mockFetch({
    'GET /users': () => fail(403, 'FORBIDDEN', 'Insufficient permissions'),
    'GET /teams': () => ok([], { meta: meta(0) }),
  })
  await useUserManagementStore.getState().loadLiveUsers()
  const s = useUserManagementStore.getState()
  assert.equal(s.mode, 'demo')
  assert.match(s.liveNotice, /Only team Owners and Admins/)
})

test('user store admin update reports server errors', async () => {
  useUserManagementStore.setState({
    mode: 'live',
    users: [{ id: 'u-dev', name: 'Dev Dana', email: 'd@example.invalid', accountType: 'N/A', role: 'Developer', status: 'Active', joinedDate: '', lastActive: '' }],
  })
  mockFetch({
    'PATCH /users/u-dev': () =>
      fail(403, 'ACCOUNT_STATUS_OUT_OF_SCOPE', "This user belongs to teams you don't manage"),
  })
  const res = await useUserManagementStore.getState().adminUpdateUser('u-dev', { status: 'Suspended' })
  assert.equal(res.ok, false)
  assert.match(res.message, /teams you don't manage/)
  assert.equal(useUserManagementStore.getState().users[0].status, 'Active')
})
