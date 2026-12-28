import assert from 'node:assert/strict'
import type { Server } from 'node:http'
import test, { after, before } from 'node:test'
import { createApp } from '../src/app.js'

let server: Server
let baseUrl = ''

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

test('GET /api/v1/public/stats returns real DB counts and visibility flag', async () => {
  const res = await fetch(`${baseUrl}/public/stats`)
  assert.equal(res.status, 200)
  const body = (await res.json()) as {
    success: boolean
    data: {
      publishedAgents: number
      completedRuns: number
      developers: number
      minAgentsThreshold: number
      visible: boolean
    }
  }
  assert.equal(body.success, true)
  assert.equal(typeof body.data.publishedAgents, 'number')
  assert.equal(typeof body.data.completedRuns, 'number')
  assert.equal(typeof body.data.developers, 'number')
  assert.equal(typeof body.data.visible, 'boolean')
})

test('GET /api/v1/public/pricing returns platform fee and plans', async () => {
  const res = await fetch(`${baseUrl}/public/pricing`)
  assert.equal(res.status, 200)
  const body = (await res.json()) as {
    success: boolean
    data: {
      freeToExplore: boolean
      platformFeeBps: number
      platformFeePercent: number
      plans: unknown[]
    }
  }
  assert.equal(body.success, true)
  assert.equal(body.data.freeToExplore, true)
  assert.equal(typeof body.data.platformFeeBps, 'number')
  assert.ok(Array.isArray(body.data.plans))
})
