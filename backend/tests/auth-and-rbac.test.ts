import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import type { Server } from 'node:http'
import test, { after, before } from 'node:test'
import jwt from 'jsonwebtoken'
import { dbPool } from '../src/config/database.js'
import { env } from '../src/config/env.js'
import { hashOpaqueToken, hashPassword } from '../src/modules/auth/auth.crypto.js'

let server: Server
let baseUrl = ''
const createdUserIds: string[] = []
const createdTeamIds: string[] = []

function extractCookies(setCookieHeaders: string[]): Record<string, string> {
  const jar: Record<string, string> = {}
  for (const header of setCookieHeaders) {
    const [pair] = header.split(';')
    if (!pair) continue
    const idx = pair.indexOf('=')
    if (idx === -1) continue
    jar[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim()
  }
  return jar
}

before(async () => {
  process.env.AUTH_RATE_LIMIT_MAX = '100'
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

test('Registration: valid, duplicate email/username, invalid email, weak password, Argon2id hash', async () => {
  const suffix = crypto.randomBytes(4).toString('hex')
  const email = `reg_${suffix}@example.invalid`
  const username = `reg_${suffix}`
  const password = 'StrongPass123!'

  // Weak password rejected
  const weakRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Test User',
      username,
      email,
      password: '123',
      passwordConfirmation: '123',
    }),
  })
  assert.equal(weakRes.status, 400)

  // Invalid email rejected
  const badEmailRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Test User',
      username,
      email: 'not-an-email',
      password,
      passwordConfirmation: password,
    }),
  })
  assert.equal(badEmailRes.status, 400)

  // Valid registration
  const okRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Test User',
      username,
      email,
      password,
      passwordConfirmation: password,
    }),
  })
  assert.equal(okRes.status, 201)
  const okBody = (await okRes.json()) as {
    success: boolean
    data: { user: { id: string; role: string; password_hash?: string }; devMailPreview: { previewPath: string } | null }
  }
  assert.equal(okBody.success, true)
  assert.equal(okBody.data.user.role, 'Viewer')
  assert.equal(okBody.data.user.password_hash, undefined)
  createdUserIds.push(okBody.data.user.id)

  // Verify Argon2id hash stored in DB (not plaintext)
  const dbRow = await dbPool.query<{ password_hash: string }>(
    'SELECT password_hash FROM users WHERE id = $1',
    [okBody.data.user.id]
  )
  assert.ok(dbRow.rows[0].password_hash.startsWith('$argon2id$'))
  assert.notEqual(dbRow.rows[0].password_hash, password)

  // Duplicate email -> 409
  const dupEmailRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Test User',
      username: `${username}_2`,
      email,
      password,
      passwordConfirmation: password,
    }),
  })
  assert.equal(dupEmailRes.status, 409)

  // Duplicate username -> 409
  const dupUserRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Test User',
      username,
      email: `other_${suffix}@example.invalid`,
      password,
      passwordConfirmation: password,
    }),
  })
  assert.equal(dupUserRes.status, 409)

  // Email verification single-use flow
  const previewPath = okBody.data.devMailPreview?.previewPath ?? ''
  const token = new URLSearchParams(previewPath.split('?')[1]).get('token') ?? ''
  assert.ok(token.length >= 16)

  const verifyRes = await fetch(`${baseUrl}/auth/verify-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  })
  assert.equal(verifyRes.status, 200)

  // Reused verification token rejected
  const reuseVerifyRes = await fetch(`${baseUrl}/auth/verify-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  })
  assert.equal(reuseVerifyRes.status, 400)
})

test('Login, rate limit headers, access token checks, refresh rotation, reuse detection, and logout', async () => {
  const suffix = crypto.randomBytes(4).toString('hex')
  const email = `login_${suffix}@example.invalid`
  const username = `login_${suffix}`
  const password = 'LoginPass123!'

  const regRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Login Tester',
      username,
      email,
      password,
      passwordConfirmation: password,
    }),
  })
  const regData = (await regRes.json()) as { data: { user: { id: string } } }
  const userId = regData.data.user.id
  createdUserIds.push(userId)

  // Nonexistent account -> 401
  const missingRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'nobody@example.invalid', password }),
  })
  assert.equal(missingRes.status, 401)
  assert.ok(missingRes.headers.get('ratelimit'))

  // Wrong password -> 401
  const wrongPwRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: email, password: 'WrongPassword1!' }),
  })
  assert.equal(wrongPwRes.status, 401)

  // Disabled account -> 401
  await dbPool.query("UPDATE users SET account_status = 'suspended' WHERE id = $1", [userId])
  const suspendedRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: email, password }),
  })
  assert.equal(suspendedRes.status, 401)
  await dbPool.query("UPDATE users SET account_status = 'active' WHERE id = $1", [userId])

  // Valid login
  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: username, password }),
  })
  assert.equal(loginRes.status, 200)
  const loginCookies = extractCookies(loginRes.headers.getSetCookie())
  assert.ok(loginCookies.af_refresh_token)
  assert.ok(loginCookies.af_csrf_token)

  const loginBody = (await loginRes.json()) as {
    data: { accessToken: string; sessionId: string }
  }
  const accessToken = loginBody.data.accessToken

  // Valid access token -> 200
  const meRes = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  assert.equal(meRes.status, 200)

  // Invalid signature -> 401
  const badSigToken = jwt.sign({ sub: userId, sid: loginBody.data.sessionId, jti: 'x' }, 'wrong-secret', {
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    expiresIn: 60,
  })
  const badSigRes = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${badSigToken}` },
  })
  assert.equal(badSigRes.status, 401)

  // Expired access token -> 401
  const expiredToken = jwt.sign(
    { sub: userId, sid: loginBody.data.sessionId, jti: 'y' },
    env.JWT_ACCESS_SECRET,
    {
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      expiresIn: -10,
    }
  )
  const expiredRes = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${expiredToken}` },
  })
  assert.equal(expiredRes.status, 401)

  // Refresh rotation
  const refreshRes = await fetch(`${baseUrl}/auth/refresh`, {
    method: 'POST',
    headers: {
      Cookie: `af_refresh_token=${loginCookies.af_refresh_token}; af_csrf_token=${loginCookies.af_csrf_token}`,
      'X-CSRF-Token': loginCookies.af_csrf_token,
    },
  })
  assert.equal(refreshRes.status, 200)
  const rotatedCookies = extractCookies(refreshRes.headers.getSetCookie())
  const rotatedBody = (await refreshRes.json()) as { data: { accessToken: string } }
  assert.notEqual(rotatedCookies.af_refresh_token, loginCookies.af_refresh_token)

  // Replay within the concurrency grace window -> 409, session stays alive
  const graceRes = await fetch(`${baseUrl}/auth/refresh`, {
    method: 'POST',
    headers: {
      Cookie: `af_refresh_token=${loginCookies.af_refresh_token}; af_csrf_token=${loginCookies.af_csrf_token}`,
      'X-CSRF-Token': loginCookies.af_csrf_token,
    },
  })
  assert.equal(graceRes.status, 409)
  const graceBody = (await graceRes.json()) as { error: { code: string } }
  assert.equal(graceBody.error.code, 'REFRESH_TOKEN_SUPERSEDED')
  const afterGraceMe = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${rotatedBody.data.accessToken}` },
  })
  assert.equal(afterGraceMe.status, 200)

  // Simulate a later replay (outside the grace window) by backdating used_at
  await dbPool.query(
    `UPDATE refresh_tokens SET used_at = used_at - INTERVAL '1 minute' WHERE token_hash = $1`,
    [hashOpaqueToken(loginCookies.af_refresh_token)]
  )

  // Reuse detection: replay OLD refresh token -> 401 & revokes session
  const reuseRes = await fetch(`${baseUrl}/auth/refresh`, {
    method: 'POST',
    headers: {
      Cookie: `af_refresh_token=${loginCookies.af_refresh_token}; af_csrf_token=${loginCookies.af_csrf_token}`,
      'X-CSRF-Token': loginCookies.af_csrf_token,
    },
  })
  assert.equal(reuseRes.status, 401)

  // Even the rotated access token's session is now revoked
  const afterReuseMe = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${rotatedBody.data.accessToken}` },
  })
  assert.equal(afterReuseMe.status, 401)

  // Login again and test logout revocation
  const login2Res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: email, password }),
  })
  const login2Cookies = extractCookies(login2Res.headers.getSetCookie())
  const login2Body = (await login2Res.json()) as { data: { accessToken: string } }

  const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${login2Body.data.accessToken}`,
      Cookie: `af_refresh_token=${login2Cookies.af_refresh_token}; af_csrf_token=${login2Cookies.af_csrf_token}`,
      'X-CSRF-Token': login2Cookies.af_csrf_token,
    },
  })
  assert.equal(logoutRes.status, 200)

  const meAfterLogout = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${login2Body.data.accessToken}` },
  })
  assert.equal(meAfterLogout.status, 401)
})

test('Concurrent refresh with the same token keeps the session alive (no false reuse)', async () => {
  const suffix = crypto.randomBytes(4).toString('hex')
  const email = `race_${suffix}@example.invalid`
  const password = 'RacePass123!'
  const regRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Race Tester',
      username: `race_${suffix}`,
      email,
      password,
      passwordConfirmation: password,
    }),
  })
  assert.equal(regRes.status, 201)
  const regBody = (await regRes.json()) as { data: { user: { id: string } } }
  createdUserIds.push(regBody.data.user.id)
  await dbPool.query("UPDATE users SET account_status = 'active' WHERE id = $1", [
    regBody.data.user.id,
  ])

  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: email, password }),
  })
  assert.equal(loginRes.status, 200)
  const cookies = extractCookies(loginRes.headers.getSetCookie())

  const results = await Promise.all(
    Array.from({ length: 5 }, () =>
      fetch(`${baseUrl}/auth/refresh`, {
        method: 'POST',
        headers: {
          Cookie: `af_refresh_token=${cookies.af_refresh_token}; af_csrf_token=${cookies.af_csrf_token}`,
          'X-CSRF-Token': cookies.af_csrf_token,
        },
      })
    )
  )
  const statuses = results.map((r) => r.status).sort()
  assert.equal(statuses.filter((s) => s === 200).length, 1, `statuses: ${statuses}`)
  assert.ok(statuses.every((s) => s === 200 || s === 409), `statuses: ${statuses}`)

  const winner = results.find((r) => r.status === 200)!
  const winnerBody = (await winner.json()) as { data: { accessToken: string } }
  const winnerCookies = extractCookies(winner.headers.getSetCookie())

  // Session still valid, and the newest refresh token keeps working
  const meRes = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${winnerBody.data.accessToken}` },
  })
  assert.equal(meRes.status, 200)
  const nextRes = await fetch(`${baseUrl}/auth/refresh`, {
    method: 'POST',
    headers: {
      Cookie: `af_refresh_token=${winnerCookies.af_refresh_token}; af_csrf_token=${winnerCookies.af_csrf_token}`,
      'X-CSRF-Token': winnerCookies.af_csrf_token,
    },
  })
  assert.equal(nextRes.status, 200)

  // Exactly one child token was minted from the original
  const children = await dbPool.query(
    `SELECT COUNT(*)::int AS n FROM refresh_tokens
     WHERE parent_token_id = (SELECT id FROM refresh_tokens WHERE token_hash = $1)`,
    [hashOpaqueToken(cookies.af_refresh_token)]
  )
  assert.equal(children.rows[0].n, 1)
})

test('Password reset: valid, expired, reused, invalid token, and existing session revocation', async () => {
  const suffix = crypto.randomBytes(4).toString('hex')
  const email = `reset_${suffix}@example.invalid`
  const username = `reset_${suffix}`
  const password = 'OldPassword123!'

  const regRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Reset Tester',
      username,
      email,
      password,
      passwordConfirmation: password,
    }),
  })
  const regData = (await regRes.json()) as { data: { user: { id: string } } }
  const userId = regData.data.user.id
  createdUserIds.push(userId)

  // Login to create an active session
  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: email, password }),
  })
  const loginBody = (await loginRes.json()) as { data: { accessToken: string } }

  // Invalid token -> 400
  const invalidRes = await fetch(`${baseUrl}/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      token: 'invalid_token_value_123456',
      newPassword: 'NewPassword123!',
      passwordConfirmation: 'NewPassword123!',
    }),
  })
  assert.equal(invalidRes.status, 400)

  // Expired token -> 400
  const expiredRaw = crypto.randomBytes(24).toString('hex')
  await dbPool.query(
    `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() - INTERVAL '1 hour')`,
    [userId, hashOpaqueToken(expiredRaw)]
  )
  const expiredResetRes = await fetch(`${baseUrl}/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      token: expiredRaw,
      newPassword: 'NewPassword123!',
      passwordConfirmation: 'NewPassword123!',
    }),
  })
  assert.equal(expiredResetRes.status, 400)

  // Forgot password -> valid token
  const forgotRes = await fetch(`${baseUrl}/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  })
  assert.equal(forgotRes.status, 200)
  const forgotBody = (await forgotRes.json()) as {
    data: { devMailPreview: { previewPath: string } | null }
  }
  const resetToken =
    new URLSearchParams((forgotBody.data.devMailPreview?.previewPath ?? '').split('?')[1]).get(
      'token'
    ) ?? ''
  assert.ok(resetToken.length >= 16)

  const okResetRes = await fetch(`${baseUrl}/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      token: resetToken,
      newPassword: 'NewPassword123!',
      passwordConfirmation: 'NewPassword123!',
    }),
  })
  assert.equal(okResetRes.status, 200)

  // Reused reset token -> 400
  const reuseResetRes = await fetch(`${baseUrl}/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      token: resetToken,
      newPassword: 'AnotherPassword123!',
      passwordConfirmation: 'AnotherPassword123!',
    }),
  })
  assert.equal(reuseResetRes.status, 400)

  // Existing session must be revoked after password reset
  const meAfterReset = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${loginBody.data.accessToken}` },
  })
  assert.equal(meAfterReset.status, 401)
})

test('Authorization (RBAC), cross-workspace isolation, and session management', async () => {
  const suffix = crypto.randomBytes(4).toString('hex')
  const password = 'RbacPass123!'

  // Unauthenticated access denied
  const unauthWallet = await fetch(`${baseUrl}/wallet`)
  assert.equal(unauthWallet.status, 401)

  // Create Viewer user
  const viewerEmail = `viewer_${suffix}@example.invalid`
  const regViewer = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Viewer User',
      username: `viewer_${suffix}`,
      email: viewerEmail,
      password,
      passwordConfirmation: password,
    }),
  })
  const viewerId = ((await regViewer.json()) as { data: { user: { id: string } } }).data.user.id
  createdUserIds.push(viewerId)

  const loginViewer = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: viewerEmail, password }),
  })
  const viewerToken = ((await loginViewer.json()) as { data: { accessToken: string } }).data
    .accessToken

  // A wallet holds only its owner's balance, so every account may read its own.
  assert.equal(
    (await fetch(`${baseUrl}/wallet`, { headers: { Authorization: `Bearer ${viewerToken}` } }))
      .status,
    200
  )
  // Viewer denied restricted operations
  assert.equal(
    (await fetch(`${baseUrl}/api-keys`, { headers: { Authorization: `Bearer ${viewerToken}` } }))
      .status,
    403
  )

  // Create Owner user + Team + Workspace
  const ownerEmail = `owner_${suffix}@example.invalid`
  const ownerHash = await hashPassword(password)
  const ownerRes = await dbPool.query<{ id: string }>(
    `INSERT INTO users (email, username, password_hash, account_status, email_verified)
     VALUES ($1, $2, $3, 'active', TRUE) RETURNING id`,
    [ownerEmail, `owner_${suffix}`, ownerHash]
  )
  const ownerId = ownerRes.rows[0].id
  createdUserIds.push(ownerId)

  const teamRes = await dbPool.query<{ id: string }>(
    `INSERT INTO teams (name, slug, owner_id) VALUES ($1, $2, $3) RETURNING id`,
    [`Team ${suffix}`, `team-${suffix}`, ownerId]
  )
  const teamId = teamRes.rows[0].id
  createdTeamIds.push(teamId)

  await dbPool.query(
    `INSERT INTO team_members (team_id, user_id, role, membership_status)
     VALUES ($1, $2, 'Owner', 'active')`,
    [teamId, ownerId]
  )

  const wsRes = await dbPool.query<{ id: string }>(
    `INSERT INTO workspaces (team_id, name, slug, owner_id)
     VALUES ($1, 'Isolated WS', 'isolated-ws', $2) RETURNING id`,
    [teamId, ownerId]
  )
  const workspaceId = wsRes.rows[0].id

  const loginOwner = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: ownerEmail, password }),
  })
  const ownerLoginBody = (await loginOwner.json()) as {
    data: { accessToken: string; sessionId: string }
  }
  const ownerToken = ownerLoginBody.data.accessToken

  // Owner permitted on wallet & teams
  assert.equal(
    (await fetch(`${baseUrl}/wallet`, { headers: { Authorization: `Bearer ${ownerToken}` } }))
      .status,
    200
  )
  assert.equal(
    (await fetch(`${baseUrl}/teams`, { headers: { Authorization: `Bearer ${ownerToken}` } }))
      .status,
    200
  )

  // Cross-workspace access denied for Viewer who is NOT in workspaceId
  const crossWsRes = await fetch(`${baseUrl}/workspaces/${workspaceId}`, {
    headers: { Authorization: `Bearer ${viewerToken}` },
  })
  assert.equal(crossWsRes.status, 403)

  // Session management: own session listing
  const sessionsRes = await fetch(`${baseUrl}/auth/sessions`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  })
  assert.equal(sessionsRes.status, 200)
  const sessionsBody = (await sessionsRes.json()) as {
    data: { sessions: { id: string }[] }
  }
  assert.ok(sessionsBody.data.sessions.length >= 1)

  // Unauthorized session revocation (Viewer trying to delete Owner's session -> 404)
  const unauthDel = await fetch(`${baseUrl}/auth/sessions/${ownerLoginBody.data.sessionId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${viewerToken}` },
  })
  assert.equal(unauthDel.status, 404)

  // Own session revocation -> 200
  const ownDel = await fetch(`${baseUrl}/auth/sessions/${ownerLoginBody.data.sessionId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${ownerToken}` },
  })
  assert.equal(ownDel.status, 200)
})
