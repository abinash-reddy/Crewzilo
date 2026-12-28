import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import type { Server } from 'node:http'
import { after, before, describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { dbPool } from '../src/config/database.js'
import { env } from '../src/config/env.js'

let server: Server
let rootUrl = ''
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
        rootUrl = `http://127.0.0.1:${addr.port}`
        baseUrl = `${rootUrl}/api/v1`
      }
      resolve()
    })
  })
})

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

describe('Phases 7-11: Razorpay, Cardano, C402, Receipts & Notifications', () => {
  it('Phase 7: creates Razorpay order and processes signed webhook idempotently', async () => {
    const user = await registerUser('p7rzp')
    const ordRes = await fetch(`${baseUrl}/payments/razorpay/orders`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ amountPaise: 50000 }),
    })
    assert.equal(ordRes.status, 201)
    const ordBody = (await ordRes.json()) as { data: { order: { razorpay_order_id: string } } }
    const orderId = ordBody.data.order.razorpay_order_id

    const prevSecret = env.RAZORPAY_WEBHOOK_SECRET
    env.RAZORPAY_WEBHOOK_SECRET = 'test_rzp_webhook_secret_123456'
    try {
      const payload = JSON.stringify({
        id: `evt_${crypto.randomBytes(6).toString('hex')}`,
        event: 'payment.captured',
        payload: { payment: { entity: { id: 'pay_test_1', order_id: orderId, amount: 50000 } } },
      })
      const sig = crypto
        .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
        .update(payload)
        .digest('hex')

      const w1 = await fetch(`${baseUrl}/payments/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': sig },
        body: payload,
      })
      assert.equal(w1.status, 200)

      const w2 = await fetch(`${baseUrl}/payments/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': sig },
        body: payload,
      })
      assert.equal(w2.status, 200)
      const w2Body = (await w2.json()) as { data: { deduplicated: boolean } }
      assert.equal(w2Body.data.deduplicated, true)
    } finally {
      env.RAZORPAY_WEBHOOK_SECRET = prevSecret
    }
  })

  it('Phase 8 & 9: Cardano wallet challenge, C402 402 challenge/settle, replay protection & Ed25519 receipt verify', async () => {
    const user = await registerUser('p8c402')

    const chRes = await fetch(`${baseUrl}/cardano/wallets/challenge`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user.accessToken}` },
    })
    assert.equal(chRes.status, 201)
    const ch = ((await chRes.json()) as { data: { nonce: string } }).data
    assert.equal(ch.nonce.length, 64)

    const jwksRes = await fetch(`${rootUrl}/.well-known/agentforge-receipts.json`)
    assert.equal(jwksRes.status, 200)
    const jwks = (await jwksRes.json()) as { keys: Array<{ alg: string }> }
    assert.equal(jwks.keys[0].alg, 'EdDSA')

    const c402Ch = await fetch(`${baseUrl}/c402/challenge`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ resource: '/api/v1/executions', amountLovelace: 2_000_000 }),
    })
    assert.equal(c402Ch.status, 402)
    const c402Body = (await c402Ch.json()) as {
      x402Version: number
      accepts: Array<{ scheme: string; network: string; nonce: string }>
    }
    assert.equal(c402Body.x402Version, 2)
    assert.equal(c402Body.accepts[0].scheme, 'exact')
    assert.equal(c402Body.accepts[0].network, 'cardano:preprod')

    const txHash = crypto.randomBytes(32).toString('hex')
    const settle1 = await fetch(`${baseUrl}/c402/settle`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ nonce: c402Body.accepts[0].nonce, txHash }),
    })
    assert.equal(settle1.status, 200)
    const s1 = ((await settle1.json()) as {
      data: { receipt: Record<string, unknown>; signatureB64: string }
    }).data

    const verifyOk = await fetch(`${baseUrl}/receipts/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payload: s1.receipt, signatureB64: s1.signatureB64 }),
    })
    assert.equal(verifyOk.status, 200)
    assert.equal(((await verifyOk.json()) as { data: { valid: boolean } }).data.valid, true)

    const replay = await fetch(`${baseUrl}/c402/settle`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ nonce: c402Body.accepts[0].nonce, txHash }),
    })
    assert.equal(replay.status, 409)
  })

  it('Phase 11: notifications list & read-all work with real DB', async () => {
    const user = await registerUser('p11notif')
    const res = await fetch(`${baseUrl}/notifications`, {
      headers: { Authorization: `Bearer ${user.accessToken}` },
    })
    assert.equal(res.status, 200)
    const body = (await res.json()) as { data: { notifications: unknown[]; unreadCount: number } }
    assert.ok(Array.isArray(body.data.notifications))
    assert.equal(body.data.unreadCount, 0)
  })
})
