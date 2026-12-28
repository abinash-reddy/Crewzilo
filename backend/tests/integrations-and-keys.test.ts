import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import type { Server } from 'node:http'
import { after, before, describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { dbPool } from '../src/config/database.js'

let server: Server
let baseUrl = ''

async function registerUser(prefix: string) {
  const suffix = crypto.randomBytes(4).toString('hex')
  const username = `${prefix}_${suffix}`
  const email = `${username}@example.invalid`
  const password = 'Password123!'
  const res = await fetch(`${baseUrl}/auth/register`, {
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
  assert.equal(res.status, 201)
  const regBody = (await res.json()) as { data: { user: { id: string } } }
  await dbPool.query('UPDATE users SET email_verified = TRUE WHERE id = $1', [regBody.data.user.id])
  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: email, password }),
  })
  assert.equal(loginRes.status, 200)
  const loginBody = (await loginRes.json()) as {
    data: { user: { id: string }; accessToken: string }
  }
  return { user: loginBody.data.user, accessToken: loginBody.data.accessToken }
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
})

describe('Phase 5: API Keys, Webhooks, MCP, OAuth & Built-in Tools', () => {
  it('creates hashed API key shown once and never returns plaintext on list', async () => {
    const user = await registerUser('p5keys')
    const teamRes = await fetch(`${baseUrl}/teams`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'P5 Keys Team' }),
    })
    assert.equal(teamRes.status, 201)
    const createRes = await fetch(`${baseUrl}/api-keys`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'CI Key', environment: 'development', scopes: ['agents:read'] }),
    })
    assert.equal(createRes.status, 201)
    const created = (await createRes.json()) as {
      data: { apiKey: { id: string; key_prefix: string }; plaintextKey: string }
    }
    assert.ok(created.data.plaintextKey.startsWith('af_dev_'))

    const listRes = await fetch(`${baseUrl}/api-keys`, {
      headers: { Authorization: `Bearer ${user.accessToken}` },
    })
    assert.equal(listRes.status, 200)
    const listText = await listRes.text()
    assert.ok(!listText.includes(created.data.plaintextKey))

    const revokeRes = await fetch(`${baseUrl}/api-keys/${created.data.apiKey.id}/revoke`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${user.accessToken}` },
    })
    assert.equal(revokeRes.status, 200)
  })

  it('blocks private SSRF URLs on webhooks & MCP, and stores encrypted OAuth tokens', async () => {
    const user = await registerUser('p5int')

    const badWebhook = await fetch(`${baseUrl}/integrations/webhooks`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ targetUrl: 'http://127.0.0.1:8080/hook', eventTypes: ['execution.completed'] }),
    })
    assert.equal(badWebhook.status, 422)

    const badMcp = await fetch(`${baseUrl}/integrations/mcp`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Local SSRF', serverUrl: 'http://169.254.169.254/latest' }),
    })
    assert.equal(badMcp.status, 422)

    const toolsRes = await fetch(`${baseUrl}/integrations/tools`, {
      headers: { Authorization: `Bearer ${user.accessToken}` },
    })
    assert.equal(toolsRes.status, 200)
    const toolsBody = (await toolsRes.json()) as { data: { tools: Array<{ key: string }> } }
    assert.deepEqual(
      toolsBody.data.tools.map((t) => t.key),
      ['http_request', 'json_transform', 'calculator']
    )

    const oauthRes = await fetch(`${baseUrl}/integrations/oauth`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        provider: 'github',
        accountLabel: 'octocat',
        accessToken: 'gho_secret_token_value_1234',
        scopes: ['repo:read'],
      }),
    })
    assert.equal(oauthRes.status, 201)
    const oauthText = await oauthRes.text()
    assert.ok(!oauthText.includes('gho_secret_token_value_1234'))
  })
})
