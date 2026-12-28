import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import type { Server } from 'node:http'
import { after, before, describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { dbPool } from '../src/config/database.js'
import { ledgerService } from '../src/modules/ledger/ledger.service.js'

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

describe('Phase 6: Integer Double-Entry Ledger, Holds & Reconciliation', () => {
  it('rejects non-integer amounts and imbalanced transactions', async () => {
    await assert.rejects(
      () =>
        ledgerService.postTransaction({
          txType: 'adjustment',
          currency: 'INR',
          entries: [
            { accountKey: 'a:INR', amountMinor: 10.5 },
            { accountKey: 'b:INR', amountMinor: -10.5 },
          ],
        }),
      (err: { code?: string }) => err.code === 'LEDGER_NON_INTEGER'
    )

    await assert.rejects(
      () =>
        ledgerService.postTransaction({
          txType: 'adjustment',
          currency: 'INR',
          entries: [
            { accountKey: 'a:INR', amountMinor: 100 },
            { accountKey: 'b:INR', amountMinor: -50 },
          ],
        }),
      (err: { code?: string }) => err.code === 'LEDGER_IMBALANCE'
    )
  })

  it('grants credits idempotently, places hold, captures with fee split, releases remainder, and reconciles', async () => {
    const admin = await registerUser('p6admin')
    const teamRes = await fetch(`${baseUrl}/teams`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${admin.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Ledger Admin Team' }),
    })
    assert.equal(teamRes.status, 201)

    const runner = await registerUser('p6runner')
    const dev = await registerUser('p6dev')
    await fetch(`${baseUrl}/teams`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${runner.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Runner Team' }),
    })

    const idem = `grant-${crypto.randomBytes(4).toString('hex')}`
    const g1 = await fetch(`${baseUrl}/admin/grant-credits`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${admin.accessToken}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idem,
      },
      body: JSON.stringify({
        userId: runner.user.id,
        currency: 'INR',
        amountMinor: 10000,
        reason: 'Phase 6 test grant',
      }),
    })
    assert.equal(g1.status, 201)

    // Retry with same Idempotency-Key must deduplicate
    const g2 = await fetch(`${baseUrl}/admin/grant-credits`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${admin.accessToken}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idem,
      },
      body: JSON.stringify({
        userId: runner.user.id,
        currency: 'INR',
        amountMinor: 10000,
        reason: 'Phase 6 test grant',
      }),
    })
    assert.equal(g2.status, 201)
    const g2Body = (await g2.json()) as { data: { grant: { deduplicated: boolean } } }
    assert.equal(g2Body.data.grant.deduplicated, true)

    // Hold 5000 paise, capture 3000 paise (2000 paise returned, 20% fee = 600, provider = 200, dev = 2200)
    const hold = await ledgerService.placeHold({
      userId: runner.user.id,
      currency: 'INR',
      amountMinor: 5000,
    })
    const cap = await ledgerService.captureHold({
      holdId: hold.holdId,
      actualMinor: 3000,
      developerUserId: dev.user.id,
      providerCostMinor: 200,
    })
    assert.equal(cap.capturedMinor, 3000)
    assert.equal(cap.releasedMinor, 2000)
    assert.equal(cap.platformFee, 600)
    assert.equal(cap.devShare, 2200)

    const balRes = await fetch(`${baseUrl}/wallet/balance`, {
      headers: { Authorization: `Bearer ${runner.accessToken}` },
    })
    assert.equal(balRes.status, 200)
    const balBody = (await balRes.json()) as {
      data: { balance: { creditsInrPaise: number; heldInrPaise: number } }
    }
    assert.equal(balBody.data.balance.creditsInrPaise, 7000)
    assert.equal(balBody.data.balance.heldInrPaise, 0)

    const recRes = await fetch(`${baseUrl}/admin/reconcile`, {
      headers: { Authorization: `Bearer ${admin.accessToken}` },
    })
    assert.equal(recRes.status, 200)
    const recBody = (await recRes.json()) as { data: { healthy: boolean; mismatches: unknown[] } }
    assert.equal(recBody.data.healthy, true)
    assert.equal(recBody.data.mismatches.length, 0)
  })
})
