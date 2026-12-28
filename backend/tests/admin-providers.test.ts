import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import type { Server } from 'node:http'
import { after, before, describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { dbPool } from '../src/config/database.js'
import { routeModel } from '../src/modules/ai/ai.modelRouter.js'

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
  const userId = regBody.data.user.id
  await dbPool.query('UPDATE users SET email_verified = TRUE WHERE id = $1', [userId])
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

describe('Phase 3: Multi-provider AI & Admin providers', () => {
  it('enforces BYOK for OpenAI and Anthropic when user has no credential', () => {
    assert.throws(
      () =>
        routeModel({
          modelConfig: { modelProvider: 'openai', modelVariant: 'gpt-4o-mini' },
          toolCount: 0,
          userProviders: new Set(),
          catalog: {
            providerMode: 'live',
            providers: {
              openai: {
                label: 'OpenAI',
                configured: true,
                keyStatus: 'valid',
                keyError: null,
                checkedAt: null,
                models: [
                  {
                    id: 'gpt-4o-mini',
                    displayName: 'GPT-4o Mini',
                    contextWindow: 128000,
                    maxOutputTokens: 16384,
                    textGeneration: true,
                    streaming: true,
                  },
                ],
                lastCall: null,
              },
            },
          },
        }),
      (err: { code?: string }) => err.code === 'BYOK_REQUIRED'
    )
  })

  it('routes OpenRouter :free model IDs cleanly', () => {
    const decision = routeModel({
      modelConfig: {
        modelProvider: 'openrouter',
        modelVariant: 'meta-llama/llama-3.3-70b-instruct:free',
      },
      toolCount: 0,
      userProviders: new Set(),
      catalog: null,
    })
    assert.equal(decision.provider, 'openrouter')
    assert.equal(decision.model, 'meta-llama/llama-3.3-70b-instruct:free')
  })

  it('blocks non-admin users from /api/v1/admin/providers and allows Owner/Admin', async () => {
    const viewer = await registerUser('p3viewer')
    const forbidden = await fetch(`${baseUrl}/admin/providers`, {
      headers: { Authorization: `Bearer ${viewer.accessToken}` },
    })
    assert.equal(forbidden.status, 403)

    const admin = await registerUser('p3admin')
    const teamRes = await fetch(`${baseUrl}/teams`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${admin.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Admin Ops Team' }),
    })
    assert.equal(teamRes.status, 201)

    const res = await fetch(`${baseUrl}/admin/providers`, {
      headers: { Authorization: `Bearer ${admin.accessToken}` },
    })
    assert.equal(res.status, 200)
    const body = (await res.json()) as {
      data: { providers: unknown[]; models: { id: string; enabled: boolean }[] }
    }
    assert.ok(Array.isArray(body.data.providers))
    assert.ok(body.data.models.length >= 10)

    const targetModel = body.data.models[0]
    const toggleOff = await fetch(`${baseUrl}/admin/providers/models/${targetModel.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${admin.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ enabled: false }),
    })
    assert.equal(toggleOff.status, 200)
    const offBody = (await toggleOff.json()) as { data: { model: { enabled: boolean } } }
    assert.equal(offBody.data.model.enabled, false)

    const toggleOn = await fetch(`${baseUrl}/admin/providers/models/${targetModel.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${admin.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ enabled: true }),
    })
    assert.equal(toggleOn.status, 200)
    const onBody = (await toggleOn.json()) as { data: { model: { enabled: boolean } } }
    assert.equal(onBody.data.model.enabled, true)
  })
})
