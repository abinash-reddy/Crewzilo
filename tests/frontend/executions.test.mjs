// Step 6 frontend: executions API client, run/monitor stores, polling
// backoff and the "why can't this agent run" helper.
import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { fail, installBrowserGlobals, mockFetch, ok, startVite } from './helpers.mjs'

let vite
let api
let stores
let polling
let blocker
let authStore
let storage

const E1 = '44444444-4444-4444-8444-444444444444'
const A1 = '11111111-1111-4111-8111-111111111111'

before(async () => {
  storage = installBrowserGlobals()
  globalThis.window = { localStorage: globalThis.localStorage }
  vite = await startVite()
  api = await vite.ssrLoadModule('/src/features/executions/api/executionsApi.ts')
  stores = await vite.ssrLoadModule('/src/features/executions/store/useExecutionStores.ts')
  polling = await vite.ssrLoadModule('/src/features/executions/hooks/usePolling.ts')
  blocker = await vite.ssrLoadModule('/src/features/executions/utils/executionBlocker.ts')
  authStore = (await vite.ssrLoadModule('/src/features/auth/store/useAuthStore.ts')).useAuthStore
  authStore.setState({ accessToken: 'tok' })
})

after(async () => {
  await vite.close()
})

function execution(overrides = {}) {
  return {
    id: E1,
    status: 'queued',
    mode: 'release',
    executionType: 'agent_chat',
    triggerSource: 'playground',
    agent: { id: A1, name: 'Helper' },
    version: { id: 'v1', versionNumber: '1.0.0' },
    startedBy: { id: 'u1', username: 'ada' },
    workspace: null,
    input: { message: 'hi' },
    output: null,
    error: null,
    limits: { timeoutMs: 60000, maxSteps: 20, maxToolCalls: 10, maxOutputChars: 50000 },
    attempts: 0,
    maxAttempts: 3,
    cancelRequested: false,
    stepCount: 0,
    toolCallCount: 0,
    durationMs: null,
    queueWaitMs: null,
    createdAt: '2026-12-17T10:00:00.000Z',
    startedAt: null,
    completedAt: null,
    updatedAt: '2026-12-17T10:00:00.000Z',
    ...overrides,
  }
}

const log = (seq) => ({ id: `l${seq}`, seq, level: 'INFO', event: 'e', message: `m${seq}`, metadata: {}, stepId: null, loggedAt: '2026-12-17T10:00:00.000Z' })

test('API client: start sends an Idempotency-Key header and a clean body', async () => {
  const calls = mockFetch({ 'POST /executions': () => ok({ execution: execution(), idempotentReplay: false }, { status: 202 }) })
  const res = await api.executionsApi.start({ agentId: A1, input: { message: 'hi' }, config: { timeoutMs: 5000 }, idempotencyKey: 'pg-abc-12345' })
  assert.equal(res.execution.id, E1)
  assert.equal(calls[0].headers.get('Idempotency-Key'), 'pg-abc-12345')
  assert.equal(calls[0].headers.get('Authorization'), 'Bearer tok')
  assert.deepEqual(JSON.parse(calls[0].body), { agentId: A1, input: { message: 'hi' }, config: { timeoutMs: 5000 } })
  assert.match(api.newIdempotencyKey(), /^pg-[A-Za-z0-9-]{8,}$/)
  assert.notEqual(api.newIdempotencyKey(), api.newIdempotencyKey())
})

test('API client: list builds filters and pagination; logs use the seq cursor', async () => {
  const calls = mockFetch({
    'GET /executions': () => ok([execution()], { meta: { page: 2, limit: 15, total: 16, totalPages: 2 } }),
    [`GET /executions/${E1}/logs`]: () => ok({ logs: [], nextAfterSeq: 7, hasMore: false, executionStatus: 'running' }),
  })
  const page = await api.executionsApi.list({ page: 2, limit: 15, status: ['failed', 'timed_out'], agentId: A1 })
  assert.equal(page.meta.totalPages, 2)
  const qs = new URLSearchParams(calls[0].search)
  assert.equal(qs.get('status'), 'failed,timed_out')
  assert.equal(qs.get('page'), '2')
  assert.equal(qs.get('agentId'), A1)
  await api.executionsApi.logs(E1, { afterSeq: 7, limit: 500 })
  assert.equal(new URLSearchParams(calls[1].search).get('afterSeq'), '7')
})

test('Error descriptions explain quota, limits, disabled engine and provider failures', () => {
  const mk = async (status, code, details) => {
    mockFetch({ 'POST /executions': () => fail(status, code, 'raw message', details) })
    try {
      await api.executionsApi.start({ agentId: A1, input: { message: 'x' } })
    } catch (e) {
      return api.describeExecutionError(e)
    }
  }
  return (async () => {
    assert.match(await mk(429, 'EXECUTION_QUOTA_EXCEEDED', { scope: 'user', limit: 3 }), /limit of 3 concurrent/)
    assert.match(await mk(429, 'EXECUTION_QUOTA_EXCEEDED', { scope: 'team', limit: 10 }), /team/)
    assert.match(await mk(422, 'LIMIT_EXCEEDS_MAXIMUM', { limits: { timeoutMs: { requested: 9e5, maximum: 120000 } } }), /timeoutMs max 120000/)
    assert.match(await mk(503, 'EXECUTION_DISABLED'), /not enabled/)
    assert.match(await mk(422, 'VERSION_NOT_EXECUTABLE', { missing: ['systemPrompt'] }), /Missing: systemPrompt/)
    assert.match(api.explainFailure('PROVIDER_NOT_CONFIGURED'), /no API key/)
    assert.equal(api.explainFailure('SOMETHING_ELSE'), null)
    assert.equal(api.formatDuration(1500), '1.5 s')
    assert.equal(api.formatDuration(null), '—')
  })()
})

test('Run store: submit, incremental polling to a terminal state, no localStorage writes', async () => {
  const run = stores.useExecutionRunStore
  run.getState().reset()
  storage.clear()
  let status = 'running'
  let logCalls = 0
  const calls = mockFetch({
    'POST /executions': () => ok({ execution: execution(), idempotentReplay: false }, { status: 202 }),
    [`GET /executions/${E1}`]: () => ok({ execution: execution({ status, output: status === 'completed' ? { text: 'done', format: 'markdown', truncated: false, provider: null, unavailableTools: [] } : null }) }),
    [`GET /executions/${E1}/steps`]: () => ok({ steps: [] }),
    [`GET /executions/${E1}/logs`]: ({ url }) => {
      logCalls++
      const after = Number(url.searchParams.get('afterSeq'))
      return ok(after === 0 ? { logs: [log(1), log(2)], nextAfterSeq: 2, hasMore: false, executionStatus: status } : { logs: [log(3)], nextAfterSeq: 3, hasMore: false, executionStatus: status })
    },
    [`GET /executions/${E1}/metrics`]: () => ok({ metrics: { executionId: E1, status: 'completed', tokens: { reported: false } } }),
    [`GET /executions/${E1}/artifacts`]: () => ok({ artifacts: [{ id: 'a1', filename: 'response.md' }] }),
  })

  const created = await run.getState().submit({ agentId: A1, message: 'hello' })
  assert.equal(created.status, 'queued')
  const key = calls[0].headers.get('Idempotency-Key')
  assert.ok(key)

  assert.equal(await run.getState().poll(), true, 'keeps polling while running')
  assert.equal(run.getState().logs.length, 2)
  assert.equal(run.getState().metrics, null, 'metrics fetched only once terminal')

  status = 'completed'
  assert.equal(await run.getState().poll(), false, 'stops at a terminal state')
  assert.deepEqual(run.getState().logs.map((l) => l.seq), [1, 2, 3], 'only new logs appended')
  assert.equal(run.getState().artifacts.length, 1)
  assert.equal(run.getState().execution.output.text, 'done')
  assert.equal(logCalls, 2)
  assert.equal(storage.size, 0, 'execution data is never persisted in the browser')

  // Second submission uses a fresh idempotency key.
  await run.getState().submit({ agentId: A1, message: 'again' })
  const keys = calls.filter((c) => c.method === 'POST').map((c) => c.headers.get('Idempotency-Key'))
  assert.notEqual(keys[0], keys[1])
})

test('Run store: server errors are surfaced without fake success', async () => {
  const run = stores.useExecutionRunStore
  run.getState().reset()
  mockFetch({ 'POST /executions': () => fail(409, 'AGENT_NOT_PUBLISHED', 'This agent is not published') })
  const res = await run.getState().submit({ agentId: A1, message: 'hi' })
  assert.equal(res, null)
  assert.equal(run.getState().execution, null)
  assert.match(run.getState().submitError, /not published/)
})

test('Run store: cancel uses the server response', async () => {
  const run = stores.useExecutionRunStore
  run.setState({ execution: execution({ status: 'running' }) })
  mockFetch({ [`POST /executions/${E1}/cancel`]: () => ok({ execution: execution({ status: 'running', cancelRequested: true }), outcome: 'requested' }, { status: 202 }) })
  await run.getState().cancel()
  assert.equal(run.getState().execution.cancelRequested, true)
  assert.equal(run.getState().execution.status, 'running', 'still running until the server confirms cancellation')
})

test('Monitor store: filters reset paging, scope comes from the server, cancel updates the row', async () => {
  const mon = stores.useExecutionMonitorStore
  const calls = mockFetch({
    'GET /executions': () => ok([execution({ status: 'running' })], { meta: { page: 1, limit: 15, total: 1, totalPages: 1, scope: 'workspace' } }),
    [`POST /executions/${E1}/cancel`]: () => ok({ execution: execution({ status: 'cancelled' }), outcome: 'cancelled' }),
  })
  mon.setState({ page: 3 })
  mon.getState().setFilters({ status: ['running'] })
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(mon.getState().page, 1)
  assert.equal(new URLSearchParams(calls[0].search).get('page'), '1')
  assert.equal(new URLSearchParams(calls[0].search).get('status'), 'running')
  assert.equal(mon.getState().scope, 'workspace')
  assert.equal(await mon.getState().loadList({ silent: true }), true, 'active rows keep list polling on')
  await mon.getState().cancel(E1)
  assert.equal(mon.getState().items[0].status, 'cancelled')
  assert.equal(mon.getState().notice, 'Execution cancelled.')
})

test('Monitor store: list errors are shown, not hidden', async () => {
  const mon = stores.useExecutionMonitorStore
  mockFetch({ 'GET /executions': () => fail(500, 'INTERNAL', 'boom') })
  assert.equal(await mon.getState().loadList(), false)
  assert.equal(mon.getState().listError, 'boom')
})

test('Polling backoff grows gently and is capped', () => {
  assert.equal(polling.nextPollDelay(0), 1500)
  assert.equal(polling.nextPollDelay(1), 2250)
  assert.equal(polling.nextPollDelay(50), 10000)
  assert.equal(polling.nextPollDelay(1, { failed: true }), 3000)
  assert.equal(polling.nextPollDelay(10, { base: 5000, max: 30000 }), 30000)
})

test('Execution blocker explains non-executable agents and providers', () => {
  const caps = {
    executionEnabled: true,
    engineReachable: true,
    providerMode: 'live',
    providers: { openai: false, anthropic: true, gemini: false },
    limits: {},
  }
  const agent = (o = {}) => ({ status: 'published', permissions: { canEdit: false }, config: null, ...o })
  const b = blocker.executionBlocker
  assert.equal(b(agent(), caps), null)
  assert.match(b(agent(), { ...caps, executionEnabled: false }), /not enabled/)
  assert.match(b(agent({ status: 'archived' }), caps), /Archived/)
  assert.match(b(agent({ status: 'draft' }), caps), /not published/)
  assert.equal(b(agent({ status: 'draft', permissions: { canEdit: true }, config: { modelProvider: 'Anthropic' } }), caps), null)
  assert.match(b(agent({ config: { modelProvider: 'OpenAI' } }), caps), /no API key/)
  assert.match(b(agent({ config: { modelProvider: 'Local Model' } }), caps), /not supported/)
  assert.equal(b(agent({ config: { modelProvider: 'OpenAI' } }), { ...caps, providerMode: 'mock' }), null)
})
