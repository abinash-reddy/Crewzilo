// Frontend API client: envelope handling, errors, pagination, token refresh.
import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { fail, installBrowserGlobals, mockFetch, ok, startVite } from './helpers.mjs'

let vite
let mod
let api
let authStore

before(async () => {
  installBrowserGlobals()
  vite = await startVite()
  mod = await vite.ssrLoadModule('/src/features/auth/api/authorizedRequest.ts')
  api = await vite.ssrLoadModule('/src/features/auth/api/userTeamWorkspaceApi.ts')
  authStore = (await vite.ssrLoadModule('/src/features/auth/store/useAuthStore.ts')).useAuthStore
})

after(async () => {
  await vite.close()
})

const sampleUser = { id: 'u1', fullName: 'Ada', email: 'ada@example.invalid', username: 'ada' }

test('returns envelope data and sends the bearer token', async () => {
  authStore.setState({ accessToken: 'tok-1' })
  const calls = mockFetch({ 'GET /users/me': () => ok({ user: sampleUser }) })
  const res = await api.usersApi.getMe()
  assert.deepEqual(res.user, sampleUser)
  assert.equal(calls[0].headers.get('Authorization'), 'Bearer tok-1')
})

test('paginated lists keep the meta block and build query strings', async () => {
  authStore.setState({ accessToken: 'tok-1' })
  const meta = { page: 2, limit: 5, total: 11, totalPages: 3 }
  const calls = mockFetch({ 'GET /users': () => ok([sampleUser], { meta }) })
  const res = await api.usersApi.listUsers({ page: 2, limit: 5, search: 'ad', status: undefined })
  assert.deepEqual(res.items, [sampleUser])
  assert.deepEqual(res.meta, meta)
  assert.equal(calls[0].search, '?page=2&limit=5&search=ad')
})

test('JSON bodies are sent for mutations', async () => {
  authStore.setState({ accessToken: 'tok-1' })
  const calls = mockFetch({
    'PATCH /teams/t1/members/m1': ({ body }) => ok({ member: { id: 'm1', ...body } }),
  })
  await api.teamsApi.updateMember('t1', 'm1', { role: 'Viewer' })
  assert.equal(calls[0].headers.get('Content-Type'), 'application/json')
  assert.equal(calls[0].body, JSON.stringify({ role: 'Viewer' }))
})

test('API errors become ApiError with status, code and details', async () => {
  authStore.setState({ accessToken: 'tok-1' })
  mockFetch({
    'POST /teams/t1/invitations': () =>
      fail(400, 'VALIDATION_ERROR', 'Request validation failed', { fieldErrors: { email: ['bad'] } }),
  })
  await assert.rejects(api.teamsApi.createInvitation('t1', { email: 'x' }), (err) => {
    assert.ok(err instanceof mod.ApiError)
    assert.equal(err.status, 400)
    assert.equal(err.code, 'VALIDATION_ERROR')
    assert.equal(err.message, 'Request validation failed')
    assert.deepEqual(err.details, { fieldErrors: { email: ['bad'] } })
    return true
  })
})

test('non-JSON and network failures are reported, never treated as success', async () => {
  authStore.setState({ accessToken: 'tok-1' })
  globalThis.fetch = async () => new Response('<html>Bad gateway</html>', { status: 502 })
  await assert.rejects(api.usersApi.getMe(), (err) => err.status === 502)

  globalThis.fetch = async () => new Response('{"success":false}', { status: 200 })
  await assert.rejects(api.usersApi.getMe(), (err) => err instanceof mod.ApiError)

  globalThis.fetch = async () => {
    throw new TypeError('Failed to fetch')
  }
  await assert.rejects(api.usersApi.getMe(), (err) => err.code === 'NETWORK_ERROR' && err.status === 0)
})

test('401 triggers one refresh and a retry with the new token', async () => {
  authStore.setState({ accessToken: 'expired' })
  const calls = mockFetch({
    'GET /teams': ({ headers }) =>
      headers.get('Authorization') === 'Bearer fresh'
        ? ok([], { meta: { page: 1, limit: 100, total: 0, totalPages: 1 } })
        : fail(401, 'INVALID_ACCESS_TOKEN', 'expired'),
    'POST /auth/refresh': () =>
      ok({ accessToken: 'fresh', user: sampleUser, sessionId: 's1' }),
  })
  const res = await api.teamsApi.listTeams()
  assert.equal(res.meta.total, 0)
  assert.deepEqual(
    calls.map((c) => `${c.method} ${c.path}`),
    ['GET /teams', 'POST /auth/refresh', 'GET /teams']
  )
  assert.equal(authStore.getState().accessToken, 'fresh')
})

test('failed refresh surfaces the 401 and clears the session', async () => {
  authStore.setState({ accessToken: 'expired', user: sampleUser })
  mockFetch({
    'GET /workspaces': () => fail(401, 'INVALID_ACCESS_TOKEN', 'expired'),
    'POST /auth/refresh': () => fail(401, 'REFRESH_TOKEN_EXPIRED', 'gone'),
  })
  await assert.rejects(api.workspacesApi.listWorkspaces(), (err) => err.status === 401)
  assert.equal(authStore.getState().accessToken, null)
  assert.equal(authStore.getState().user, null)
})

test('concurrent refreshes are single-flight and retry once on SUPERSEDED', async () => {
  const { authApi } = await vite.ssrLoadModule('/src/features/auth/api/authApi.ts')
  let refreshCalls = 0
  mockFetch({
    'POST /auth/refresh': () => {
      refreshCalls += 1
      return refreshCalls === 1
        ? fail(409, 'REFRESH_TOKEN_SUPERSEDED', 'rotated by another tab')
        : ok({ accessToken: 'after-retry', user: sampleUser, sessionId: 's1' })
    },
  })
  const [a, b, c] = await Promise.all([authApi.refresh(), authApi.refresh(), authApi.refresh()])
  assert.equal(refreshCalls, 2, 'one request + one retry, shared by all callers')
  assert.equal(a.accessToken, 'after-retry')
  assert.equal(b, a)
  assert.equal(c, a)
})
