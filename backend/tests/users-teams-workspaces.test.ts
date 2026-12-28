import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import type { Server } from 'node:http'
import test, { after, before } from 'node:test'
import { dbPool } from '../src/config/database.js'

let server: Server
let baseUrl = ''
const createdUserIds: string[] = []
const createdTeamIds: string[] = []

async function registerAndLogin(label: string) {
  const suffix = crypto.randomBytes(4).toString('hex')
  const email = `${label}_${suffix}@example.invalid`
  const username = `${label}_${suffix}`
  const password = 'UserTeamPass123!'

  const regRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: `Test ${label}`,
      username,
      email,
      password,
      passwordConfirmation: password,
    }),
  })
  assert.equal(regRes.status, 201)
  const regJson = (await regRes.json()) as { data: { user: { id: string } } }
  const userId = regJson.data.user.id
  createdUserIds.push(userId)

  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: email, password }),
  })
  assert.equal(loginRes.status, 200)
  const loginJson = (await loginRes.json()) as { data: { accessToken: string } }

  return { userId, email, username, token: loginJson.data.accessToken }
}

before(async () => {
  process.env.AUTH_RATE_LIMIT_MAX = '200'
  const { createApp } = await import('../src/app.js')
  const app = createApp()
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address()
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}/api/v1`
      }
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

test('Users API: get/update own profile, duplicate username, unauthorized access, activity', async () => {
  const userA = await registerAndLogin('uA')
  const userB = await registerAndLogin('uB')

  // Get own profile
  const meRes = await fetch(`${baseUrl}/users/me`, {
    headers: { Authorization: `Bearer ${userA.token}` },
  })
  assert.equal(meRes.status, 200)

  // Update own profile
  const patchRes = await fetch(`${baseUrl}/users/me`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${userA.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fullName: 'Updated User A',
      location: 'Hyderabad, India',
      skills: ['TypeScript', 'PostgreSQL'],
    }),
  })
  assert.equal(patchRes.status, 200)

  // Duplicate username rejected -> 409
  const dupUsernameRes = await fetch(`${baseUrl}/users/me`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${userA.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username: userB.username }),
  })
  assert.equal(dupUsernameRes.status, 409)

  // Unauthorized profile access -> 403
  const otherGetRes = await fetch(`${baseUrl}/users/${userB.userId}`, {
    headers: { Authorization: `Bearer ${userA.token}` },
  })
  assert.equal(otherGetRes.status, 403)

  // Unauthorized admin update -> 403
  const adminPatchDenied = await fetch(`${baseUrl}/users/${userB.userId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${userA.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ accountStatus: 'suspended' }),
  })
  assert.equal(adminPatchDenied.status, 403)

  // Activity summary
  const activityRes = await fetch(`${baseUrl}/users/${userA.userId}/activity`, {
    headers: { Authorization: `Bearer ${userA.token}` },
  })
  assert.equal(activityRes.status, 200)
})

test('Teams, Members, Invitations, and Workspaces full lifecycle with RBAC and isolation', async () => {
  const owner = await registerAndLogin('owner')
  const member = await registerAndLogin('member')
  const outsider = await registerAndLogin('outsider')

  // Create Team (Owner membership created transactionally)
  const createTeamRes = await fetch(`${baseUrl}/teams`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${owner.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name: 'Alpha Engineering', description: 'Core team' }),
  })
  assert.equal(createTeamRes.status, 201)
  const team = ((await createTeamRes.json()) as { data: { team: { id: string; myRole: string } } }).data.team
  createdTeamIds.push(team.id)
  assert.equal(team.myRole, 'Owner')

  // List teams with search
  const listTeamsRes = await fetch(`${baseUrl}/teams?search=Alpha`, {
    headers: { Authorization: `Bearer ${owner.token}` },
  })
  assert.equal(listTeamsRes.status, 200)

  // Outsider unauthorized team access -> 403
  const outsiderTeamRes = await fetch(`${baseUrl}/teams/${team.id}`, {
    headers: { Authorization: `Bearer ${outsider.token}` },
  })
  assert.equal(outsiderTeamRes.status, 403)

  // Update team
  const updateTeamRes = await fetch(`${baseUrl}/teams/${team.id}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${owner.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ description: 'Updated description' }),
  })
  assert.equal(updateTeamRes.status, 200)

  // Create Invitation
  const invRes = await fetch(`${baseUrl}/teams/${team.id}/invitations`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${owner.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: member.email, role: 'Developer' }),
  })
  assert.equal(invRes.status, 201)
  const invJson = (await invRes.json()) as {
    data: {
      invitation: { id: string }
      devMailPreview: { previewPath: string } | null
    }
  }
  const invId = invJson.data.invitation.id
  const invToken =
    new URLSearchParams((invJson.data.devMailPreview?.previewPath ?? '').split('?')[1]).get(
      'token'
    ) ?? ''
  assert.ok(invToken.length >= 16)

  // Duplicate invitation rejected -> 409
  const dupInvRes = await fetch(`${baseUrl}/teams/${team.id}/invitations`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${owner.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: member.email, role: 'Developer' }),
  })
  assert.equal(dupInvRes.status, 409)

  // Email mismatch rejection -> 403
  const mismatchRes = await fetch(`${baseUrl}/invitations/${invId}/accept`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${outsider.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ token: invToken }),
  })
  assert.equal(mismatchRes.status, 403)

  // Unverified recipient email cannot accept -> 403 EMAIL_NOT_VERIFIED
  const unverifiedRes = await fetch(`${baseUrl}/invitations/${invId}/accept`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${member.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ token: invToken }),
  })
  assert.equal(unverifiedRes.status, 403)
  assert.equal(
    ((await unverifiedRes.json()) as { error: { code: string } }).error.code,
    'EMAIL_NOT_VERIFIED'
  )
  await dbPool.query('UPDATE users SET email_verified = TRUE WHERE id = $1', [member.userId])

  // Accept invitation -> 200
  const acceptRes = await fetch(`${baseUrl}/invitations/${invId}/accept`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${member.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ token: invToken }),
  })
  assert.equal(acceptRes.status, 200)

  // Reuse invitation token rejected -> 409
  const reuseRes = await fetch(`${baseUrl}/invitations/${invId}/accept`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${member.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ token: invToken }),
  })
  assert.equal(reuseRes.status, 409)

  // List members & check final Owner protection
  const membersRes = await fetch(`${baseUrl}/teams/${team.id}/members`, {
    headers: { Authorization: `Bearer ${owner.token}` },
  })
  assert.equal(membersRes.status, 200)
  const membersList = ((await membersRes.json()) as {
    data: { id: string; userId: string; role: string }[]
  }).data
  const ownerMember = membersList.find((m) => m.userId === owner.userId)!
  const devMember = membersList.find((m) => m.userId === member.userId)!

  // Prevent final Owner removal -> 409
  const delFinalOwnerRes = await fetch(
    `${baseUrl}/teams/${team.id}/members/${ownerMember.id}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${owner.token}` },
    }
  )
  assert.equal(delFinalOwnerRes.status, 409)

  // Prevent non-admin Developer from escalating themselves to Owner -> 403
  const escRes = await fetch(`${baseUrl}/teams/${team.id}/members/${devMember.id}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${member.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ role: 'Owner' }),
  })
  assert.equal(escRes.status, 403)

  // Owner updates member role to Admin
  const roleUpdRes = await fetch(`${baseUrl}/teams/${team.id}/members/${devMember.id}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${owner.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ role: 'Admin' }),
  })
  assert.equal(roleUpdRes.status, 200)

  // Workspaces: create workspace
  const createWsRes = await fetch(`${baseUrl}/workspaces`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${owner.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ teamId: team.id, name: 'AI Research WS' }),
  })
  assert.equal(createWsRes.status, 201)
  const ws = ((await createWsRes.json()) as { data: { workspace: { id: string } } }).data
    .workspace

  // Cross-team workspace access denied for outsider -> 403
  const outsiderWsRes = await fetch(`${baseUrl}/workspaces/${ws.id}`, {
    headers: { Authorization: `Bearer ${outsider.token}` },
  })
  assert.equal(outsiderWsRes.status, 403)

  // Prevent non-team member assignment to workspace -> 400
  const assignOutsiderRes = await fetch(`${baseUrl}/workspaces/${ws.id}/members`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${owner.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ userId: outsider.userId, role: 'Developer' }),
  })
  assert.equal(assignOutsiderRes.status, 400)

  // Assign valid team member to workspace -> 201
  const assignMemberRes = await fetch(`${baseUrl}/workspaces/${ws.id}/members`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${owner.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ userId: member.userId, role: 'Developer' }),
  })
  assert.equal(assignMemberRes.status, 201)

  // Update workspace + setAsDefault
  const updWsRes = await fetch(`${baseUrl}/workspaces/${ws.id}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${owner.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name: 'AI Research Updated', setAsDefault: true }),
  })
  assert.equal(updWsRes.status, 200)

  // Delete workspace authorized
  const delWsRes = await fetch(`${baseUrl}/workspaces/${ws.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${owner.token}` },
  })
  assert.equal(delWsRes.status, 200)

  // Verify audit logs and notifications were persisted
  const auditCount = await dbPool.query<{ c: string }>(
    `SELECT COUNT(*)::text AS c FROM audit_logs WHERE team_id = $1`,
    [team.id]
  )
  assert.ok(Number(auditCount.rows[0].c) >= 3)

  const notifCount = await dbPool.query<{ c: string }>(
    `SELECT COUNT(*)::text AS c FROM notifications WHERE user_id = $1`,
    [owner.userId]
  )
  assert.ok(Number(notifCount.rows[0].c) >= 1)
})
