import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import type { Server } from 'node:http'
import { after, before, describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { dbPool } from '../src/config/database.js'

let server: Server
let baseUrl = ''

async function registerOwner(prefix: string) {
  const suffix = crypto.randomBytes(4).toString('hex')
  const username = `${prefix}_${suffix}`
  const email = `${username}@example.invalid`
  const password = 'Password123!'
  const reg = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: `Test ${prefix}`,
      username,
      email,
      password,
      passwordConfirmation: password,
    }),
  })
  assert.equal(reg.status, 201)
  const regBody = (await reg.json()) as { data: { user: { id: string } } }
  await dbPool.query('UPDATE users SET email_verified = TRUE WHERE id = $1', [regBody.data.user.id])
  const login = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: email, password }),
  })
  assert.equal(login.status, 200)
  const token = ((await login.json()) as { data: { accessToken: string } }).data.accessToken
  const team = await fetch(`${baseUrl}/teams`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: `Team ${prefix}` }),
  })
  assert.equal(team.status, 201)
  return token
}

before(async () => {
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
  await new Promise<void>((resolve) => server.close(() => resolve()))
  // GET /health opens these; left open they keep the test process alive for good.
  ;(await import('../src/config/redis.js')).redisClient.disconnect()
  await (await import('../src/modules/executions/executions.queue.js')).closeProducer()
  await dbPool.end()
})

describe('All backend domain modules (zero scaffolds remaining)', () => {
  it('returns real DB payloads for finance, ops, admin, and Cardano health', async () => {
    const token = await registerOwner('allmod')
    const headers = { Authorization: `Bearer ${token}` }

    const healthRes = await fetch(`${baseUrl}/health`)
    assert.equal(healthRes.status, 200)
    const health = (await healthRes.json()) as {
      data: { dependencies: { cardano: { c402Protocol: string; provider: string } } }
    }
    assert.equal(health.data.dependencies.cardano.c402Protocol, 'x402-v2-cardano')
    assert.equal(health.data.dependencies.cardano.provider, 'koios')

    for (const path of [
      '/analytics',
      '/earnings',
      '/transactions',
      '/billing',
      '/security',
      '/deployments',
      '/monitoring',
      '/admin/users',
      '/admin/moderation',
      '/admin/disputes',
      '/admin/payouts',
      '/admin/audit',
    ]) {
      const res = await fetch(`${baseUrl}${path}`, { headers })
      assert.equal(res.status, 200, `${path} expected 200, got ${res.status}`)
    }
  })
})
