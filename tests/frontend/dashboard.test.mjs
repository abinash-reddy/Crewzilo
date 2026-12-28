// Pure logic behind the dashboard: run activity, success rate, service health
// and relative times.
import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { installBrowserGlobals, startVite } from './helpers.mjs'

let vite
let activity
let system
let time

before(async () => {
  installBrowserGlobals()
  globalThis.window = { localStorage: globalThis.localStorage }
  vite = await startVite()
  activity = await vite.ssrLoadModule('/src/features/overview/runActivity.ts')
  system = await vite.ssrLoadModule('/src/features/system/useSystemStatus.ts')
  time = await vite.ssrLoadModule('/src/lib/timeAgo.ts')
})
after(() => vite?.close())

test('runActivity keeps empty days, splits outcomes and ignores unfinished or old runs', () => {
  const now = new Date(2026, 2, 10, 12)
  const at = (day, hour = 9) => new Date(2026, 2, day, hour).toISOString()
  const days = activity.runActivity(
    [
      { status: 'completed', createdAt: at(10) },
      { status: 'completed', createdAt: at(10, 23) },
      { status: 'failed', createdAt: at(9) },
      { status: 'timed_out', createdAt: at(9) },
      { status: 'running', createdAt: at(10) },
      { status: 'completed', createdAt: at(1) },
    ],
    7,
    now
  )
  assert.equal(days.length, 7)
  assert.deepEqual([days[0].key, days[6].key], ['2026-03-04', '2026-03-10'])
  assert.deepEqual([days[6].completed, days[6].unfinished], [2, 0])
  assert.deepEqual([days[5].completed, days[5].unfinished], [0, 2])
  assert.equal(days.reduce((n, d) => n + d.completed + d.unfinished, 0), 4)
})

test('successRate is null, not zero, when nothing has finished', () => {
  assert.equal(activity.successRate({}), null)
  assert.equal(activity.successRate({ running: 3, cancelled: 1 }), null)
  assert.equal(activity.successRate({ completed: 3, failed: 1 }), 0.75)
  assert.equal(activity.successRate({ failed: 2 }), 0)
})

test('describeHealth names the part that stops agents', () => {
  const health = (engine, queue = 'up') => ({
    db: 'online',
    queue: 'online',
    cardano: 'simulation',
    dependencies: {
      aiEngine: { status: engine },
      executionQueue: { status: queue, reason: queue === 'up' ? null : 'No worker is running.' },
      cardano: { network: 'preprod' },
    },
  })
  assert.equal(system.describeHealth(undefined, false).ready, null)
  assert.match(system.describeHealth(undefined, true).problem, /server is not responding/)
  assert.deepEqual([system.describeHealth(health('connected'), false).ready, system.describeHealth(health('connected'), false).problem], [true, null])
  assert.match(system.describeHealth(health('unavailable'), false).problem, /AI engine is offline/)
  assert.equal(system.describeHealth(health('connected', 'down'), false).problem, 'No worker is running.')
})

test('timeAgo handles recent, old and invalid times', () => {
  const now = Date.parse('2026-03-10T12:00:00Z')
  assert.equal(time.timeAgo('2026-03-10T11:59:40Z', now), 'just now')
  assert.equal(time.timeAgo('2026-03-10T09:00:00Z', now), '3 hours ago')
  assert.equal(time.timeAgo('2026-03-09T11:00:00Z', now), 'yesterday')
  assert.match(time.timeAgo('2025-01-02T12:00:00Z', now), /2025/)
  assert.equal(time.timeAgo('nonsense', now), '—')
})
