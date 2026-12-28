// Step 7 frontend: AI catalog/credentials client, SSE stream parsing, live
// stream state in the run store, and provider error explanations.
import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { fail, installBrowserGlobals, mockFetch, ok, startVite } from './helpers.mjs'

let vite
let ai
let api
let stores
let storage

const E1 = '44444444-4444-4444-8444-444444444444'
const KEY = 'sk-ant-frontend-test-KEY-1234'

before(async () => {
  storage = installBrowserGlobals()
  globalThis.window = { localStorage: globalThis.localStorage }
  vite = await startVite()
  ai = await vite.ssrLoadModule('/src/features/ai/api/aiApi.ts')
  api = await vite.ssrLoadModule('/src/features/executions/api/executionsApi.ts')
  stores = await vite.ssrLoadModule('/src/features/executions/store/useExecutionStores.ts')
  const { useAuthStore } = await vite.ssrLoadModule('/src/features/auth/store/useAuthStore.ts')
  useAuthStore.setState({ accessToken: 'tok' })
})

after(async () => {
  await vite.close()
})

const credential = (o = {}) => ({
  id: 'c1', provider: 'anthropic', providerLabel: 'Anthropic', label: 'Anthropic key', keyHint: '…1234', keyVersion: 1,
  validationStatus: 'valid', validationError: null, lastValidatedAt: null, createdAt: '', updatedAt: '', ...o,
})

function sseResponse(blocks) {
  const enc = new TextEncoder()
  return new Response(
    new ReadableStream({
      start(c) {
        for (const b of blocks) c.enqueue(enc.encode(b))
        c.close()
      },
    }),
    { status: 200, headers: { 'Content-Type': 'text/event-stream' } }
  )
}

test('credentials client: key is sent once in the body, never in the URL or browser storage', async () => {
  const calls = mockFetch({
    'POST /ai/credentials': ({ body }) => ok({ credential: credential({ provider: body.provider }) }, { status: 201 }),
    'PATCH /ai/credentials/c1': () => ok({ credential: credential({ validationStatus: 'unchecked' }) }),
    'POST /ai/credentials/c1/validate': () => ok({ credential: credential() }),
    'DELETE /ai/credentials/c1': () => ok({ id: 'c1', deleted: true }),
  })
  const created = await ai.aiApi.createCredential({ provider: 'anthropic', apiKey: KEY })
  assert.equal(created.credential.keyHint, '…1234')
  assert.equal(JSON.parse(calls[0].body).apiKey, KEY)
  assert.ok(!calls[0].path.includes(KEY) && !calls[0].search.includes(KEY))
  await ai.aiApi.updateCredential('c1', { apiKey: KEY })
  await ai.aiApi.validateCredential('c1')
  await ai.aiApi.deleteCredential('c1')
  assert.deepEqual(calls.map((c) => `${c.method} ${c.path}`), [
    'POST /ai/credentials', 'PATCH /ai/credentials/c1', 'POST /ai/credentials/c1/validate', 'DELETE /ai/credentials/c1',
  ])
  assert.ok(![...storage.values()].some((v) => v.includes(KEY)), "key never written to localStorage")
})

test('catalog client: query parameters and unknown values stay unknown', async () => {
  const calls = mockFetch({ 'GET /ai/models': () => ok({ engineReachable: true, providerMode: 'live', models: [] }) })
  await ai.aiApi.models({ provider: 'gemini', scope: 'all' })
  assert.equal(calls[0].search, '?provider=gemini&scope=all')
  assert.equal(ai.formatContext(null), 'unknown')
  assert.equal(ai.formatContext(1048576), '1,049K tokens')
  assert.equal(ai.formatTokens(null), 'not reported')
  assert.equal(ai.formatTokens(0), '0')
})

test('stream client: parses SSE blocks split across chunks, skips heartbeats, stops at done', async () => {
  const exec = { id: E1, status: 'completed' }
  const calls = mockFetch({
    [`GET /executions/${E1}/stream`]: () =>
      sseResponse([
        `event: snapshot\ndata: ${JSON.stringify({ execution: { id: E1, status: 'queued' } })}\n\n: heartbeat\n\n`,
        'event: delta\ndata: {"callIndex":0,"text":"Hel',
        'lo"}\n\nevent: delta\ndata: {"callIndex":0,"text":" world"}\n\n',
        `event: done\ndata: ${JSON.stringify({ execution: exec })}\n\nevent: delta\ndata: {"text":"after done"}\n\n`,
      ]),
  })
  const events = []
  await api.executionsApi.stream(E1, (e) => events.push(e), new AbortController().signal)
  assert.equal(calls[0].headers.get('Authorization'), 'Bearer tok')
  assert.deepEqual(events.map((e) => e.event), ['snapshot', 'delta', 'delta', 'done'])
  assert.equal(events.filter((e) => e.event === 'delta').map((e) => e.data.text).join(''), 'Hello world')
})

test('stream client: 404 for executions the caller cannot see is an error, not an empty stream', async () => {
  mockFetch({ [`GET /executions/${E1}/stream`]: () => fail(404, 'EXECUTION_NOT_FOUND', 'Execution not found') })
  await assert.rejects(api.executionsApi.stream(E1, () => undefined, new AbortController().signal), /Execution not found/)
})

test('run store: live deltas and model calls apply once, only to the current run', () => {
  const store = stores.useExecutionRunStore
  store.getState().reset()
  store.setState({ execution: { id: E1, status: 'running' } })
  const apply = store.getState().applyStreamEvent
  apply(E1, { event: 'delta', data: { callIndex: 0, text: 'Hi ' } })
  apply(E1, { event: 'delta', data: { callIndex: 0, text: 'there' } })
  apply('other-run', { event: 'delta', data: { callIndex: 0, text: 'ignored' } })
  const call = { callIndex: 0, provider: 'gemini', model: 'gemini-2.5-flash', inputTokens: null }
  apply(E1, { event: 'model_call', data: { call } })
  apply(E1, { event: 'model_call', data: { call } })
  assert.equal(store.getState().streamText, 'Hi there')
  assert.equal(store.getState().modelCalls.length, 1)
  assert.equal(store.getState().modelCalls[0].inputTokens, null, 'unreported usage stays null')
  // A finished run never moves back to an active status.
  store.setState({ execution: { id: E1, status: 'completed' } })
  apply(E1, { event: 'status', data: { execution: { id: E1, status: 'running' } } })
  assert.equal(store.getState().execution.status, 'completed')
})

test('provider error codes have plain-language explanations', () => {
  for (const code of [
    'PROVIDER_QUOTA_EXHAUSTED', 'PROVIDER_AUTHENTICATION_FAILED', 'MODEL_NOT_AVAILABLE', 'PROVIDER_TIMEOUT',
    'STREAM_INTERRUPTED', 'PROVIDER_RATE_LIMITED', 'MODEL_CONTEXT_LIMIT_EXCEEDED', 'INVALID_MODEL_PARAMETERS',
  ]) {
    assert.ok(api.explainFailure(code), code)
  }
  assert.match(api.explainFailure('PROVIDER_TIMEOUT'), /not retried/)
})
