/**
 * Step 4.1 / 4.2 security & integration audit tests for Users, Teams, Invitations
 * and Workspaces. Each block maps to a finding fixed in this step, plus an
 * endpoint sweep so every implemented route is exercised at least once.
 */
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import type { Server } from 'node:http'
import test, { after, before } from 'node:test'
import { dbPool } from '../src/config/database.js'

let server: Server
let baseUrl = ''
const createdUserIds: string[] = []
const createdTeamIds: string[] = []

interface TestUser {
  userId: string
  email: string
  token: string
}

before(async () => {
  process.env.AUTH_RATE_LIMIT_MAX = '500'
  process.env.RATE_LIMIT_MAX = '5000'
  const { createApp } = await import('../src/app.js')
  const app = createApp()
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address()
      if (addr && typeof addr === 'object') baseUrl = `http://127.0.0.1:${addr.port}/api/v1`
      resolve()
    })
  })
})

after(async () => {
  for (const teamId of createdTeamIds) {
    await dbPool.query('UPDATE audit_logs SET team_id = NULL WHERE team_id = $1', [teamId]).catch(() => undefined)
    await dbPool.query('DELETE FROM teams WHERE id = $1', [teamId]).catch(() => undefined)
  }
  for (const userId of createdUserIds) {
    await dbPool.query('DELETE FROM audit_logs WHERE actor_user_id = $1', [userId]).catch(() => undefined)
    await dbPool.query('DELETE FROM security_events WHERE user_id = $1', [userId]).catch(() => undefined)
    await dbPool.query('DELETE FROM users WHERE id = $1', [userId]).catch(() => undefined)
  }
  await new Promise<void>((resolve) => server.close(() => resolve()))
  await dbPool.end()
})

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

async function api(
  method: string,
  path: string,
  user: TestUser | null,
  body?: unknown
): Promise<{ status: number; json: any }> {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(user ? { Authorization: `Bearer ${user.token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  return { status: res.status, json: await res.json().catch(() => null) }
}

async function newUser(label: string, { verified = true } = {}): Promise<TestUser> {
  const suffix = crypto.randomBytes(4).toString('hex')
  const email = `${label}_${suffix}@example.invalid`
  const password = 'SecAudit123!'
  const reg = await api('POST', '/auth/register', null, {
    fullName: `Sec ${label}`,
    username: `${label}_${suffix}`,
    email,
    password,
    passwordConfirmation: password,
  })
  assert.equal(reg.status, 201, JSON.stringify(reg.json))
  const userId = reg.json.data.user.id as string
  createdUserIds.push(userId)
  if (verified) {
    await dbPool.query('UPDATE users SET email_verified = TRUE WHERE id = $1', [userId])
  }
  const login = await api('POST', '/auth/login', null, { identifier: email, password })
  assert.equal(login.status, 200)
  return { userId, email, token: login.json.data.accessToken }
}

async function newTeam(owner: TestUser, name = 'Sec Team'): Promise<string> {
  const res = await api('POST', '/teams', owner, { name })
  assert.equal(res.status, 201)
  createdTeamIds.push(res.json.data.team.id)
  return res.json.data.team.id
}

/**
 * Adds a user to a team the only supported way: invitation + acceptance by the
 * (verified) recipient. Returns the team_members id.
 */
async function addToTeam(owner: TestUser, teamId: string, user: TestUser, role: string) {
  const inv = await invite(owner, teamId, user.email, { role })
  assert.equal(inv.status, 201, JSON.stringify(inv.json))
  const acc = await api('POST', `/invitations/${inv.id}/accept`, user, { token: inv.token })
  assert.equal(acc.status, 200, JSON.stringify(acc.json))
  return memberIdOf(teamId, user.userId)
}

async function memberIdOf(teamId: string, userId: string): Promise<string> {
  const res = await dbPool.query('SELECT id FROM team_members WHERE team_id = $1 AND user_id = $2', [teamId, userId])
  assert.equal(res.rowCount, 1)
  return res.rows[0].id as string
}

async function membershipCount(teamId: string, userId: string): Promise<number> {
  const res = await dbPool.query(
    'SELECT COUNT(*)::int AS n FROM team_members WHERE team_id = $1 AND user_id = $2',
    [teamId, userId]
  )
  return res.rows[0].n as number
}

async function invite(
  admin: TestUser,
  teamId: string,
  email: string,
  extra: Record<string, unknown> = {}
) {
  const res = await api('POST', `/teams/${teamId}/invitations`, admin, {
    email,
    role: 'Developer',
    ...extra,
  })
  const token =
    res.status === 201
      ? new URLSearchParams(String(res.json.data.devMailPreview?.previewPath ?? '').split('?')[1]).get('token') ?? ''
      : ''
  return { status: res.status, json: res.json, id: res.json?.data?.invitation?.id as string, token }
}

// ---------------------------------------------------------------------------
// V1 — user directory & admin updates are team-scoped
// ---------------------------------------------------------------------------

test('V1: user directory, profiles, activity and admin updates are scoped to managed teams', async () => {
  const ownerA = await newUser('ownerA')
  const memberA = await newUser('memberA')
  const ownerB = await newUser('ownerB')
  const memberB = await newUser('memberB')
  const teamA = await newTeam(ownerA, 'Team A')
  const teamB = await newTeam(ownerB, 'Team B')
  await addToTeam(ownerA, teamA, memberA, 'Developer')
  await addToTeam(ownerB, teamB, memberB, 'Developer')

  // Directory only lists users from teams ownerA manages
  const list = await api('GET', '/users?limit=100', ownerA)
  assert.equal(list.status, 200)
  const ids = (list.json.data as { id: string }[]).map((u) => u.id)
  assert.ok(ids.includes(memberA.userId))
  assert.ok(ids.includes(ownerA.userId))
  assert.ok(!ids.includes(memberB.userId), 'must not list users of other teams')
  assert.ok(!ids.includes(ownerB.userId))
  assert.equal(list.json.meta.total, ids.length)

  // Profile & activity of foreign users are forbidden
  assert.equal((await api('GET', `/users/${memberB.userId}`, ownerA)).status, 403)
  assert.equal((await api('GET', `/users/${memberB.userId}/activity`, ownerA)).status, 403)
  // ...but allowed for own team members
  assert.equal((await api('GET', `/users/${memberA.userId}`, ownerA)).status, 200)
  assert.equal((await api('GET', `/users/${memberA.userId}/activity`, ownerA)).status, 200)
  // Plain members cannot read each other
  assert.equal((await api('GET', `/users/${ownerA.userId}`, memberA)).status, 403)

  // Cannot suspend a user outside your teams (previously possible platform-wide)
  const foreignSuspend = await api('PATCH', `/users/${memberB.userId}`, ownerA, { accountStatus: 'suspended' })
  assert.equal(foreignSuspend.status, 403)
  const { rows } = await dbPool.query('SELECT account_status FROM users WHERE id = $1', [memberB.userId])
  assert.equal(rows[0].account_status, 'active')

  // Admin update of own member works; self-admin-update is refused
  const rename = await api('PATCH', `/users/${memberA.userId}`, ownerA, { title: 'Staff Engineer' })
  assert.equal(rename.status, 200)
  assert.equal(rename.json.data.user.title, 'Staff Engineer')
  assert.equal((await api('PATCH', `/users/${ownerA.userId}`, ownerA, { title: 'x' })).status, 403)

  // Global account status needs authority over every team the target is in
  await addToTeam(ownerB, teamB, memberA, 'Viewer')
  const crossSuspend = await api('PATCH', `/users/${memberA.userId}`, ownerA, { accountStatus: 'suspended' })
  assert.equal(crossSuspend.status, 403)
  assert.equal(crossSuspend.json.error.code, 'ACCOUNT_STATUS_OUT_OF_SCOPE')

  // Developer (no team:manage) cannot list users at all
  assert.equal((await api('GET', '/users', memberB)).status, 403)
})

test('V1: admins cannot admin-update peers or superiors', async () => {
  const owner = await newUser('rankOwner')
  const adminA = await newUser('rankAdminA')
  const adminB = await newUser('rankAdminB')
  const dev = await newUser('rankDev')
  const team = await newTeam(owner)
  await addToTeam(owner, team, adminA, 'Admin')
  await addToTeam(owner, team, adminB, 'Admin')
  await addToTeam(owner, team, dev, 'Developer')

  assert.equal((await api('PATCH', `/users/${adminB.userId}`, adminA, { title: 'x' })).status, 403)
  assert.equal((await api('PATCH', `/users/${owner.userId}`, adminA, { accountStatus: 'suspended' })).status, 403)
  assert.equal((await api('PATCH', `/users/${dev.userId}`, adminA, { accountStatus: 'suspended' })).status, 200)
  assert.equal((await api('PATCH', `/users/${dev.userId}`, adminA, { accountStatus: 'active' })).status, 200)
})

// ---------------------------------------------------------------------------
// V7 — email change resets verification
// ---------------------------------------------------------------------------

test('V7: changing email resets verification and issues a new verification email', async () => {
  const user = await newUser('emailchg')
  const before = await api('GET', '/users/me', user)
  assert.equal(before.json.data.user.emailVerified, true)

  // Unchanged email (different case) keeps verification
  const same = await api('PATCH', '/users/me', user, { email: user.email.toUpperCase(), title: 'Dev' })
  assert.equal(same.status, 200)
  assert.equal(same.json.data.user.emailVerified, true)
  assert.equal(same.json.data.emailVerification, null)

  const newEmail = `changed_${crypto.randomBytes(4).toString('hex')}@example.invalid`
  const changed = await api('PATCH', '/users/me', user, { email: newEmail })
  assert.equal(changed.status, 200)
  assert.equal(changed.json.data.user.email, newEmail)
  assert.equal(changed.json.data.user.emailVerified, false)
  assert.equal(changed.json.data.emailVerification.required, true)
  assert.ok(changed.json.data.emailVerification.devMailPreview?.previewPath)

  // Profile field persistence & clearing
  const cleared = await api('PATCH', '/users/me', user, { phone: '', skills: ['Go', 'Rust'] })
  assert.equal(cleared.json.data.user.phone, '')
  assert.deepEqual(cleared.json.data.user.skills, ['Go', 'Rust'])

  // Duplicate email of another account -> 409
  const other = await newUser('emailother')
  assert.equal((await api('PATCH', '/users/me', user, { email: other.email })).status, 409)
})

// ---------------------------------------------------------------------------
// Invitations: V2, V5, V6, V7, V9
// ---------------------------------------------------------------------------

test('V2: invitation cannot target a workspace of another team', async () => {
  const attacker = await newUser('attacker')
  const victimOwner = await newUser('victimOwner')
  const attackerTeam = await newTeam(attacker, 'Attacker Team')
  const victimTeam = await newTeam(victimOwner, 'Victim Team')
  const ws = await api('POST', '/workspaces', victimOwner, { teamId: victimTeam, name: 'Secret WS' })
  assert.equal(ws.status, 201)

  const res = await invite(attacker, attackerTeam, 'accomplice@example.invalid', {
    workspaceId: ws.json.data.workspace.id,
    role: 'Admin',
  })
  assert.equal(res.status, 400)
  assert.equal(res.json.error.code, 'WORKSPACE_NOT_IN_TEAM')

  // A workspace of the same team is accepted and the invitee gets a seat
  const own = await api('POST', '/workspaces', attacker, { teamId: attackerTeam, name: 'Own WS' })
  const invitee = await newUser('wsInvitee')
  const ok = await invite(attacker, attackerTeam, invitee.email, { workspaceId: own.json.data.workspace.id })
  assert.equal(ok.status, 201)
  assert.equal((await api('POST', `/invitations/${ok.id}/accept`, invitee, { token: ok.token })).status, 200)
  const wsMembers = await api('GET', `/workspaces/${own.json.data.workspace.id}/members`, attacker)
  assert.ok((wsMembers.json.data.members as { userId: string }[]).some((m) => m.userId === invitee.userId))
})

test('V5/V9: resend, cancel, reject and expiry follow the invitation lifecycle', async () => {
  const owner = await newUser('lifeOwner')
  const team = await newTeam(owner)
  const invitee = await newUser('lifeInvitee')

  // Cancel pending -> ok; cancel again -> 409; resend cancelled -> 409
  const a = await invite(owner, team, 'cancel_me@example.invalid')
  assert.equal((await api('DELETE', `/invitations/${a.id}`, owner)).status, 200)
  assert.equal((await api('DELETE', `/invitations/${a.id}`, owner)).status, 409)
  assert.equal((await api('POST', `/invitations/${a.id}/resend`, owner)).status, 409)

  // Accepted invitation cannot be re-opened or cancelled
  const b = await invite(owner, team, invitee.email)
  assert.equal((await api('POST', `/invitations/${b.id}/accept`, invitee, { token: b.token })).status, 200)
  assert.equal((await api('POST', `/invitations/${b.id}/resend`, owner)).status, 409)
  assert.equal((await api('DELETE', `/invitations/${b.id}`, owner)).status, 409)
  const { rows } = await dbPool.query('SELECT status FROM team_invitations WHERE id = $1', [b.id])
  assert.equal(rows[0].status, 'accepted')

  // Reject flow: reject once, second reject -> 409
  const rejecter = await newUser('rejecter')
  const c = await invite(owner, team, rejecter.email)
  assert.equal((await api('POST', `/invitations/${c.id}/reject`, rejecter, { token: c.token })).status, 200)
  assert.equal((await api('POST', `/invitations/${c.id}/reject`, rejecter, { token: c.token })).status, 409)
  assert.equal((await api('POST', `/invitations/${c.id}/accept`, rejecter, { token: c.token })).status, 409)

  // Expiry: listed as expired, accept -> 410; resend issues a new token and old one stops working
  const late = await newUser('late')
  const d = await invite(owner, team, late.email)
  await dbPool.query(`UPDATE team_invitations SET expires_at = NOW() - INTERVAL '1 hour' WHERE id = $1`, [d.id])
  const listed = await api('GET', `/teams/${team}/invitations`, owner)
  assert.equal((listed.json.data.invitations as { id: string; status: string }[]).find((i) => i.id === d.id)?.status, 'expired')
  assert.equal((await api('POST', `/invitations/${d.id}/accept`, late, { token: d.token })).status, 410)

  const resent = await api('POST', `/invitations/${d.id}/resend`, owner)
  assert.equal(resent.status, 200)
  const newToken = new URLSearchParams(String(resent.json.data.devMailPreview.previewPath).split('?')[1]).get('token')!
  assert.notEqual(newToken, d.token)
  assert.equal((await api('POST', `/invitations/${d.id}/accept`, late, { token: d.token })).status, 400)
  assert.equal((await api('POST', `/invitations/${d.id}/accept`, late, { token: newToken })).status, 200)

  // Tokens are stored hashed, never raw
  const stored = await dbPool.query('SELECT token_hash FROM team_invitations WHERE id = $1', [d.id])
  assert.notEqual(stored.rows[0].token_hash, newToken)
  assert.ok(!JSON.stringify(listed.json).includes('token'), 'invitation list must not expose tokens')
})

test('V6/V7: acceptance needs a verified, matching email and never alters an existing membership', async () => {
  const owner = await newUser('accOwner')
  const team = await newTeam(owner)

  // Unverified recipient -> 403 EMAIL_NOT_VERIFIED
  const unverified = await newUser('unverified', { verified: false })
  const inv = await invite(owner, team, unverified.email)
  const res = await api('POST', `/invitations/${inv.id}/accept`, unverified, { token: inv.token })
  assert.equal(res.status, 403)
  assert.equal(res.json.error.code, 'EMAIL_NOT_VERIFIED')

  // Wrong account -> 403 mismatch; bad token -> 400
  const stranger = await newUser('stranger')
  assert.equal((await api('POST', `/invitations/${inv.id}/accept`, stranger, { token: inv.token })).status, 403)
  await dbPool.query('UPDATE users SET email_verified = TRUE WHERE id = $1', [unverified.userId])
  assert.equal((await api('POST', `/invitations/${inv.id}/accept`, unverified, { token: 'x'.repeat(43) })).status, 400)

  // Inviting someone who is already a member -> 409
  assert.equal((await invite(owner, team, owner.email)).status, 409)

  // Sole Owner cannot be demoted by accepting an invitation (invite created before membership)
  const member = await newUser('accMember')
  const pre = await invite(owner, team, member.email, { role: 'Viewer' })
  await dbPool.query(
    `INSERT INTO team_members (team_id, user_id, role, membership_status) VALUES ($1, $2, 'Admin', 'active')`,
    [team, member.userId]
  )
  const dup = await api('POST', `/invitations/${pre.id}/accept`, member, { token: pre.token })
  assert.equal(dup.status, 409)
  assert.equal(dup.json.error.code, 'ALREADY_MEMBER')
  const role = await dbPool.query('SELECT role FROM team_members WHERE team_id = $1 AND user_id = $2', [team, member.userId])
  assert.equal(role.rows[0].role, 'Admin', 'existing role must be unchanged')
  const stillPending = await dbPool.query('SELECT status FROM team_invitations WHERE id = $1', [pre.id])
  assert.equal(stillPending.rows[0].status, 'pending', 'failed accept must roll back')
})

test('Transactions: concurrent accepts of one invitation succeed exactly once', async () => {
  const owner = await newUser('raceOwner')
  const team = await newTeam(owner)
  const invitee = await newUser('raceInvitee')
  const inv = await invite(owner, team, invitee.email)
  const results = await Promise.all(
    Array.from({ length: 4 }, () => api('POST', `/invitations/${inv.id}/accept`, invitee, { token: inv.token }))
  )
  const statuses = results.map((r) => r.status)
  assert.equal(statuses.filter((s) => s === 200).length, 1, String(statuses))
  assert.ok(statuses.every((s) => s === 200 || s === 409), String(statuses))
  const count = await dbPool.query('SELECT COUNT(*)::int AS n FROM team_members WHERE team_id = $1 AND user_id = $2', [team, invitee.userId])
  assert.equal(count.rows[0].n, 1)
})

// ---------------------------------------------------------------------------
// V8 — team role hierarchy & owner protection
// ---------------------------------------------------------------------------

test('V8: role hierarchy, escalation attempts and final-owner protection', async () => {
  const owner = await newUser('hOwner')
  const adminA = await newUser('hAdminA')
  const adminB = await newUser('hAdminB')
  const dev = await newUser('hDev')
  const team = await newTeam(owner)
  const adminAId = await addToTeam(owner, team, adminA, 'Admin')
  const adminBId = await addToTeam(owner, team, adminB, 'Admin')
  const devId = await addToTeam(owner, team, dev, 'Developer')
  const members = await api('GET', `/teams/${team}/members`, owner)
  const ownerMemberId = (members.json.data as { id: string; userId: string }[]).find((m) => m.userId === owner.userId)!.id

  // Developer cannot change anyone, including themselves
  assert.equal((await api('PATCH', `/teams/${team}/members/${devId}`, dev, { role: 'Admin' })).status, 403)
  // Admin cannot touch a peer Admin or themselves
  assert.equal((await api('PATCH', `/teams/${team}/members/${adminBId}`, adminA, { role: 'Viewer' })).status, 403)
  assert.equal((await api('PATCH', `/teams/${team}/members/${adminBId}`, adminA, { membershipStatus: 'suspended' })).status, 403)
  assert.equal((await api('DELETE', `/teams/${team}/members/${adminBId}`, adminA)).status, 403)
  assert.equal((await api('PATCH', `/teams/${team}/members/${adminAId}`, adminA, { role: 'Owner' })).status, 403)
  // Admin cannot promote anyone to Owner, or touch the Owner
  assert.equal((await api('PATCH', `/teams/${team}/members/${devId}`, adminA, { role: 'Owner' })).status, 403)
  assert.equal((await api('PATCH', `/teams/${team}/members/${ownerMemberId}`, adminA, { role: 'Viewer' })).status, 403)
  // Admin can manage lower roles, up to their own level
  assert.equal((await api('PATCH', `/teams/${team}/members/${devId}`, adminA, { role: 'Collaborator' })).status, 200)
  assert.equal((await api('PATCH', `/teams/${team}/members/${devId}`, adminA, { role: 'Admin' })).status, 200)
  assert.equal((await api('PATCH', `/teams/${team}/members/${devId}`, owner, { role: 'Developer' })).status, 200)

  // Final Owner: cannot demote, suspend or remove; works once a second owner exists
  assert.equal((await api('PATCH', `/teams/${team}/members/${ownerMemberId}`, owner, { role: 'Admin' })).status, 409)
  assert.equal((await api('PATCH', `/teams/${team}/members/${ownerMemberId}`, owner, { membershipStatus: 'suspended' })).status, 409)
  assert.equal((await api('DELETE', `/teams/${team}/members/${ownerMemberId}`, owner)).status, 409)
  assert.equal((await api('PATCH', `/teams/${team}/members/${adminAId}`, owner, { role: 'Owner' })).status, 200)
  assert.equal((await api('PATCH', `/teams/${team}/members/${ownerMemberId}`, owner, { role: 'Admin' })).status, 200)

  // Admin can remove a Developer
  assert.equal((await api('DELETE', `/teams/${team}/members/${devId}`, adminB)).status, 200)
})

// ---------------------------------------------------------------------------
// V3/V4 — workspace roles & suspension
// ---------------------------------------------------------------------------

test('V3/V4: workspace role grants are bounded and suspended members lose access', async () => {
  const owner = await newUser('wOwner')
  const admin = await newUser('wAdmin')
  const dev = await newUser('wDev')
  const team = await newTeam(owner)
  const devTeamMemberId = await addToTeam(owner, team, dev, 'Developer')
  await addToTeam(owner, team, admin, 'Admin')
  const ws = await api('POST', '/workspaces', owner, { teamId: team, name: 'Bounded WS' })
  const wsId = ws.json.data.workspace.id as string

  // Team Admin sees and manages the workspace without a seat
  const adminList = await api('GET', `/workspaces?teamId=${team}`, admin)
  assert.ok((adminList.json.data as { id: string }[]).some((w) => w.id === wsId))
  assert.equal((await api('GET', `/workspaces/${wsId}`, admin)).json.data.workspace.myRole, 'Admin')

  // Admin cannot grant Owner, nor assign themselves
  assert.equal((await api('POST', `/workspaces/${wsId}/members`, admin, { userId: dev.userId, role: 'Owner' })).status, 403)
  assert.equal((await api('POST', `/workspaces/${wsId}/members`, admin, { userId: admin.userId, role: 'Admin' })).status, 403)
  const seat = await api('POST', `/workspaces/${wsId}/members`, admin, { userId: dev.userId, role: 'Developer' })
  assert.equal(seat.status, 201)
  const seatId = seat.json.data.member.id as string

  // Owner gives the admin a Viewer seat; effective role stays Admin (team role)
  const adminSeat = await api('POST', `/workspaces/${wsId}/members`, owner, { userId: admin.userId, role: 'Viewer' })
  assert.equal(adminSeat.status, 201)
  assert.equal((await api('GET', `/workspaces/${wsId}`, admin)).json.data.workspace.myRole, 'Admin')
  // Admin cannot raise their own seat to Owner
  assert.equal(
    (await api('PATCH', `/workspaces/${wsId}/members/${adminSeat.json.data.member.id}`, admin, { role: 'Owner' })).status,
    403
  )
  // Developer with a seat cannot manage members
  assert.equal((await api('PATCH', `/workspaces/${wsId}/members/${seatId}`, dev, { role: 'Admin' })).status, 403)
  assert.equal((await api('GET', `/workspaces/${wsId}`, dev)).status, 200)

  // Suspend the developer at team level -> loses workspace access and listing
  assert.equal((await api('PATCH', `/teams/${team}/members/${devTeamMemberId}`, owner, { membershipStatus: 'suspended' })).status, 200)
  assert.equal((await api('GET', `/workspaces/${wsId}`, dev)).status, 403)
  assert.equal((await api('GET', `/workspaces/${wsId}/members`, dev)).status, 403)
  const devList = await api('GET', '/workspaces', dev)
  assert.ok(!(devList.json.data as { id: string }[]).some((w) => w.id === wsId))

  // Reactivate -> access returns
  assert.equal((await api('PATCH', `/teams/${team}/members/${devTeamMemberId}`, owner, { membershipStatus: 'active' })).status, 200)
  assert.equal((await api('GET', `/workspaces/${wsId}`, dev)).status, 200)
})

// ---------------------------------------------------------------------------
// Endpoint sweep: every implemented route responds as documented
// ---------------------------------------------------------------------------

test('Endpoint sweep: every Users/Teams/Invitations/Workspaces route works end to end', async () => {
  const owner = await newUser('sweepOwner')
  const joiner = await newUser('sweepJoiner')
  const extra = await newUser('sweepExtra')
  const hit = new Set<string>()
  const call = async (method: string, route: string, path: string, user: TestUser | null, body?: unknown, expected = 200) => {
    const res = await api(method, path, user, body)
    assert.equal(res.status, expected, `${method} ${route} -> ${res.status} ${JSON.stringify(res.json?.error ?? '')}`)
    assert.equal(res.json.success, expected < 400)
    hit.add(`${method} ${route}`)
    return res.json
  }

  // Unauthenticated access is rejected everywhere
  assert.equal((await api('GET', '/users/me', null)).status, 401)
  assert.equal((await api('GET', '/teams', null)).status, 401)
  assert.equal((await api('GET', '/workspaces', null)).status, 401)

  // Users
  await call('GET', '/users/me', '/users/me', owner)
  await call('PATCH', '/users/me', '/users/me', owner, { bio: 'sweep' })
  const team = (await call('POST', '/teams', '/teams', owner, { name: 'Sweep Team' }, 201)).data.team
  createdTeamIds.push(team.id)
  await call('GET', '/users', '/users?limit=5', owner)
  await call('GET', '/users/:id', `/users/${owner.userId}`, owner)
  await call('GET', '/users/:id/activity', `/users/${owner.userId}/activity`, owner)

  // Teams
  const listed = await call('GET', '/teams', '/teams?search=Sweep', owner)
  assert.ok(listed.meta && typeof listed.meta.total === 'number')
  await call('GET', '/teams/:teamId', `/teams/${team.id}`, owner)
  await call('PATCH', '/teams/:teamId', `/teams/${team.id}`, owner, { description: 'swept' })
  const direct = await call('POST', '/teams/:teamId/members', `/teams/${team.id}/members`, owner, { userId: extra.userId, role: 'Viewer' }, 403)
  assert.equal(direct.error.code, 'INVITATION_REQUIRED')
  await addToTeam(owner, team.id, extra, 'Viewer')
  const member = { id: await memberIdOf(team.id, extra.userId) }
  await call('GET', '/teams/:teamId/members', `/teams/${team.id}/members?role=Viewer`, owner)
  await call('PATCH', '/teams/:teamId/members/:memberId', `/teams/${team.id}/members/${member.id}`, owner, { role: 'Collaborator' })
  await call('PATCH', '/users/:id', `/users/${extra.userId}`, owner, { title: 'Swept' })

  // Invitations
  const inv = await invite(owner, team.id, joiner.email)
  assert.equal(inv.status, 201)
  hit.add('POST /teams/:teamId/invitations')
  await call('GET', '/teams/:teamId/invitations', `/teams/${team.id}/invitations`, owner)
  const resent = await call('POST', '/invitations/:id/resend', `/invitations/${inv.id}/resend`, owner)
  const token = new URLSearchParams(String(resent.data.devMailPreview.previewPath).split('?')[1]).get('token')!
  await call('POST', '/invitations/:id/accept', `/invitations/${inv.id}/accept`, joiner, { token })
  const inv2 = await invite(owner, team.id, 'reject_sweep@example.invalid')
  await call('DELETE', '/invitations/:id', `/invitations/${inv2.id}`, owner)
  const rejecter = await newUser('sweepRejecter')
  const inv3 = await invite(owner, team.id, rejecter.email)
  await call('POST', '/invitations/:id/reject', `/invitations/${inv3.id}/reject`, rejecter, { token: inv3.token })

  // Workspaces
  const ws = (await call('POST', '/workspaces', '/workspaces', owner, { teamId: team.id, name: 'Sweep WS' }, 201)).data.workspace
  await call('GET', '/workspaces', `/workspaces?teamId=${team.id}`, owner)
  await call('GET', '/workspaces/:workspaceId', `/workspaces/${ws.id}`, owner)
  await call('PATCH', '/workspaces/:workspaceId', `/workspaces/${ws.id}`, owner, { name: 'Sweep WS 2' })
  const seat = (await call('POST', '/workspaces/:workspaceId/members', `/workspaces/${ws.id}/members`, owner, { userId: joiner.userId, role: 'Developer' }, 201)).data.member
  await call('GET', '/workspaces/:workspaceId/members', `/workspaces/${ws.id}/members`, owner)
  await call('PATCH', '/workspaces/:workspaceId/members/:memberId', `/workspaces/${ws.id}/members/${seat.id}`, owner, { role: 'Viewer' })
  await call('DELETE', '/workspaces/:workspaceId/members/:memberId', `/workspaces/${ws.id}/members/${seat.id}`, owner)
  await call('DELETE', '/workspaces/:workspaceId', `/workspaces/${ws.id}`, owner)

  // Member removal & team deletion (refused while audit history exists)
  await call('DELETE', '/teams/:teamId/members/:memberId', `/teams/${team.id}/members/${member.id}`, owner)
  const del = await api('DELETE', `/teams/${team.id}`, owner)
  assert.ok([200, 409].includes(del.status), String(del.status))
  hit.add('DELETE /teams/:teamId')
  const bare = (await call('POST', '/teams', '/teams', joiner, { name: 'Disposable' }, 201)).data.team
  createdTeamIds.push(bare.id)

  // No secrets in any profile payload
  const me = await api('GET', '/users/me', owner)
  const payload = JSON.stringify(me.json)
  for (const secret of ['password', 'hash', 'token']) {
    assert.ok(!payload.toLowerCase().includes(secret), `profile leaks "${secret}"`)
  }

  assert.equal(hit.size, 30, `routes exercised: ${[...hit].sort().join(', ')}`)
})

// ---------------------------------------------------------------------------
// Step 4.2 — membership requires consent (invitation acceptance)
// ---------------------------------------------------------------------------

test('4.2 consent: administrators cannot add arbitrary users directly', async () => {
  const owner = await newUser('cOwner')
  const admin = await newUser('cAdmin')
  const victim = await newUser('cVictim')
  const outsider = await newUser('cOutsider')
  const team = await newTeam(owner)
  await addToTeam(owner, team, admin, 'Admin')

  // Owner and Admin are both refused, whatever the body says.
  for (const actor of [owner, admin]) {
    for (const body of [{ userId: victim.userId, role: 'Viewer' }, { userId: victim.userId, role: 'Admin' }, {}]) {
      const res = await api('POST', `/teams/${team}/members`, actor, body)
      assert.equal(res.status, 403, JSON.stringify(res.json))
      assert.equal(res.json.error.code, 'INVITATION_REQUIRED')
    }
  }
  // An unknown user id gets the identical answer, so the route cannot probe accounts.
  const ghost = await api('POST', `/teams/${team}/members`, owner, { userId: crypto.randomUUID(), role: 'Viewer' })
  assert.equal(ghost.status, 403)
  assert.equal(ghost.json.error.code, 'INVITATION_REQUIRED')
  // Outsiders are stopped by team authority first.
  const out = await api('POST', `/teams/${team}/members`, outsider, { userId: outsider.userId })
  assert.equal(out.status, 403)
  assert.equal(out.json.error.code, 'TEAM_FORBIDDEN')

  assert.equal(await membershipCount(team, victim.userId), 0, 'no membership may be created')
  assert.equal(await membershipCount(team, outsider.userId), 0)
  // Not visible to the team admins either, since no membership exists.
  assert.equal((await api('GET', `/users/${victim.userId}`, owner)).status, 403)

  // The consented path still works: invite, then the verified recipient accepts.
  const inv = await invite(admin, team, victim.email, { role: 'Collaborator' })
  assert.equal(inv.status, 201)
  assert.equal(await membershipCount(team, victim.userId), 0, 'an invitation alone grants nothing')
  const acc = await api('POST', `/invitations/${inv.id}/accept`, victim, { token: inv.token })
  assert.equal(acc.status, 200)
  assert.deepEqual(acc.json.data, { teamId: team, role: 'Collaborator' })
  const row = await dbPool.query(
    'SELECT role, membership_status FROM team_members WHERE team_id = $1 AND user_id = $2',
    [team, victim.userId]
  )
  assert.deepEqual(row.rows[0], { role: 'Collaborator', membership_status: 'active' })
  // Single use: replaying the accepted invitation does nothing.
  const replay = await api('POST', `/invitations/${inv.id}/accept`, victim, { token: inv.token })
  assert.equal(replay.status, 409)
  assert.equal(await membershipCount(team, victim.userId), 1)
})

test('4.2 consent: an invitation only ever creates membership in its own team', async () => {
  const ownerA = await newUser('xOwnerA')
  const ownerB = await newUser('xOwnerB')
  const invitee = await newUser('xInvitee')
  const teamA = await newTeam(ownerA, 'Team A')
  const teamB = await newTeam(ownerB, 'Team B')
  const wsB = await api('POST', '/workspaces', ownerB, { teamId: teamB, name: 'B Space' })
  assert.equal(wsB.status, 201)

  // Team A cannot smuggle a team B workspace into its invitation.
  const smuggle = await invite(ownerA, teamA, invitee.email, { workspaceId: wsB.json.data.workspace.id })
  assert.equal(smuggle.status, 400)
  assert.equal(smuggle.json.error.code, 'WORKSPACE_NOT_IN_TEAM')

  const inv = await invite(ownerA, teamA, invitee.email)
  assert.equal(inv.status, 201)
  // Team B's owner has no authority over team A's invitation.
  assert.equal((await api('POST', `/invitations/${inv.id}/resend`, ownerB)).status, 403)
  assert.equal((await api('DELETE', `/invitations/${inv.id}`, ownerB)).status, 403)
  assert.equal((await api('GET', `/teams/${teamA}/invitations`, ownerB)).status, 403)

  const acc = await api('POST', `/invitations/${inv.id}/accept`, invitee, { token: inv.token })
  assert.equal(acc.status, 200)
  assert.equal(acc.json.data.teamId, teamA)
  assert.equal(await membershipCount(teamA, invitee.userId), 1)
  assert.equal(await membershipCount(teamB, invitee.userId), 0, 'no membership in the other team')
  const seats = await dbPool.query(
    'SELECT COUNT(*)::int AS n FROM workspace_members WHERE workspace_id = $1 AND user_id = $2',
    [wsB.json.data.workspace.id, invitee.userId]
  )
  assert.equal(seats.rows[0].n, 0, 'no seat in the other team\'s workspace')
})

test('4.2 consent: acceptance keeps existing roles and concurrent accepts of different invitations make one membership', async () => {
  const owner = await newUser('dOwner')
  const invitee = await newUser('dInvitee')
  const team = await newTeam(owner)

  // Two distinct valid invitations for the same person (e.g. a race between two
  // admins). The second is seeded directly because the API refuses duplicates.
  const first = await invite(owner, team, invitee.email, { role: 'Viewer' })
  assert.equal(first.status, 201)
  const rawToken = crypto.randomBytes(32).toString('base64url')
  const second = await dbPool.query(
    `INSERT INTO team_invitations (team_id, invited_by_user_id, email, role, token_hash, status, expires_at)
     VALUES ($1, $2, $3, 'Admin', $4, 'pending', NOW() + INTERVAL '1 day') RETURNING id`,
    [team, owner.userId, invitee.email, crypto.createHash('sha256').update(rawToken).digest('hex')]
  )
  const secondId = second.rows[0].id as string

  const results = await Promise.all([
    api('POST', `/invitations/${first.id}/accept`, invitee, { token: first.token }),
    api('POST', `/invitations/${secondId}/accept`, invitee, { token: rawToken }),
    api('POST', `/invitations/${first.id}/accept`, invitee, { token: first.token }),
    api('POST', `/invitations/${secondId}/accept`, invitee, { token: rawToken }),
  ])
  const statuses = results.map((r) => r.status)
  assert.equal(statuses.filter((s) => s === 200).length, 1, String(statuses))
  assert.ok(statuses.every((s) => s === 200 || s === 409), `no 500s: ${statuses}`)
  assert.equal(await membershipCount(team, invitee.userId), 1, 'exactly one membership row')

  // Whichever invitation won, its role is the membership role, and the losing
  // invitation is still pending (its failed transaction rolled back).
  const winner = results.find((r) => r.status === 200)!.json.data.role as string
  const row = await dbPool.query('SELECT role FROM team_members WHERE team_id = $1 AND user_id = $2', [team, invitee.userId])
  assert.equal(row.rows[0].role, winner)
  const statusRows = await dbPool.query(
    'SELECT status FROM team_invitations WHERE id = ANY($1::uuid[]) ORDER BY status',
    [[first.id, secondId]]
  )
  assert.deepEqual(statusRows.rows.map((r) => r.status), ['accepted', 'pending'])

  // Later acceptance of the leftover invitation never changes the role.
  const leftover = winner === 'Viewer' ? { id: secondId, token: rawToken } : { id: first.id, token: first.token }
  const late = await api('POST', `/invitations/${leftover.id}/accept`, invitee, { token: leftover.token })
  assert.equal(late.status, 409)
  assert.equal(late.json.error.code, 'ALREADY_MEMBER')
  const after = await dbPool.query('SELECT role FROM team_members WHERE team_id = $1 AND user_id = $2', [team, invitee.userId])
  assert.equal(after.rows[0].role, winner, 'existing role must be unchanged')
})

// ---------------------------------------------------------------------------
// Step 4.2 — activity counts are scoped like activity records
// ---------------------------------------------------------------------------

test('4.2 activity: counts and events are limited to teams the viewer manages', async () => {
  const ownerA = await newUser('aOwnerA')
  const ownerB = await newUser('aOwnerB')
  const devA = await newUser('aDevA')
  const shared = await newUser('aShared')
  const teamA = await newTeam(ownerA, 'Activity A')
  const teamB = await newTeam(ownerB, 'Activity B')
  await addToTeam(ownerA, teamA, devA, 'Developer')
  await addToTeam(ownerA, teamA, shared, 'Developer')
  await addToTeam(ownerB, teamB, shared, 'Developer')

  const wsA = (await api('POST', '/workspaces', ownerA, { teamId: teamA, name: 'A Space' })).json.data.workspace.id as string
  const wsB = (await api('POST', '/workspaces', ownerB, { teamId: teamB, name: 'B Space' })).json.data.workspace.id as string

  // The shared member runs 2 executions in team A, 3 in team B and 1 personal.
  const agent = await dbPool.query(
    `INSERT INTO agents (owner_id, name, slug, short_description)
     VALUES ($1, 'Scope agent', $2, 'activity scoping test') RETURNING id`,
    [shared.userId, `scope-agent-${crypto.randomBytes(4).toString('hex')}`]
  )
  const agentId = agent.rows[0].id as string
  const plan: Array<string | null> = [wsA, wsA, wsB, wsB, wsB, null]
  for (const ws of plan) {
    await dbPool.query('INSERT INTO executions (agent_id, user_id, workspace_id) VALUES ($1, $2, $3)', [agentId, shared.userId, ws])
  }
  // Audit events of the shared member in each team.
  const ev = async (teamId: string, action: string) =>
    (await dbPool.query(
      `INSERT INTO audit_logs (actor_user_id, team_id, action, resource_type) VALUES ($1, $2, $3, 'test') RETURNING id`,
      [shared.userId, teamId, action]
    )).rows[0].id as string
  const eventA = await ev(teamA, 'test.scope_a')
  const eventB = await ev(teamB, 'test.scope_b')

  try {
    const asA = await api('GET', `/users/${shared.userId}/activity`, ownerA)
    assert.equal(asA.status, 200)
    assert.equal(asA.json.data.activity.scope, 'managedTeams')
    assert.equal(asA.json.data.activity.teamCount, 1, 'team A owner must not learn about team B membership')
    assert.equal(asA.json.data.activity.executionCount, 2, 'team A owner sees only team A executions')
    const idsA = asA.json.data.activity.recentEvents.map((e: { id: string }) => e.id)
    assert.ok(idsA.includes(eventA))
    assert.ok(!idsA.includes(eventB), 'team B events must not leak to team A')

    const asB = await api('GET', `/users/${shared.userId}/activity`, ownerB)
    assert.equal(asB.status, 200)
    assert.equal(asB.json.data.activity.teamCount, 1)
    assert.equal(asB.json.data.activity.executionCount, 3)
    const idsB = asB.json.data.activity.recentEvents.map((e: { id: string }) => e.id)
    assert.ok(idsB.includes(eventB) && !idsB.includes(eventA))

    // Self view keeps the full picture.
    const self = await api('GET', `/users/${shared.userId}/activity`, shared)
    assert.equal(self.json.data.activity.scope, 'self')
    assert.equal(self.json.data.activity.teamCount, 2)
    assert.equal(self.json.data.activity.executionCount, 6)

    // Team B's owner has no relation to team A's developer; a plain developer
    // has no management authority at all.
    assert.equal((await api('GET', `/users/${devA.userId}/activity`, ownerB)).status, 403)
    assert.equal((await api('GET', `/users/${shared.userId}/activity`, devA)).status, 403)

    // Suspension in team A: the owner still manages that membership, but the
    // active-team count drops and team B stays invisible.
    const sharedInA = await memberIdOf(teamA, shared.userId)
    assert.equal((await api('PATCH', `/teams/${teamA}/members/${sharedInA}`, ownerA, { membershipStatus: 'suspended' })).status, 200)
    const suspended = await api('GET', `/users/${shared.userId}/activity`, ownerA)
    assert.equal(suspended.json.data.activity.teamCount, 0)
    assert.equal(suspended.json.data.activity.executionCount, 2)
  } finally {
    await dbPool.query('DELETE FROM executions WHERE agent_id = $1', [agentId])
    await dbPool.query('DELETE FROM agents WHERE id = $1', [agentId])
  }
})
