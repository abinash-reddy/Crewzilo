// Step 5 frontend: agents/marketplace API client, adapters, My Agents store,
// creation-studio sync and version helpers.
import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { fail, installBrowserGlobals, mockFetch, ok, startVite } from './helpers.mjs'

let vite
let api
let adapters
let managed
let detail
let myAgents
let sync
let changelog
let authStore
let storage

const A1 = '11111111-1111-4111-8111-111111111111'
const A2 = '22222222-2222-4222-8222-222222222222'
const V1 = '33333333-3333-4333-8333-333333333333'

before(async () => {
  storage = installBrowserGlobals()
  globalThis.window = { localStorage: globalThis.localStorage }
  vite = await startVite()
  api = await vite.ssrLoadModule('/src/features/agents/api/agentsApi.ts')
  adapters = await vite.ssrLoadModule('/src/features/agents/adapters/marketplaceAdapters.ts')
  managed = await vite.ssrLoadModule('/src/features/agents/adapters/managedAgentAdapters.ts')
  detail = await vite.ssrLoadModule('/src/features/agents/hooks/useLiveAgentDetail.ts')
  myAgents = (await vite.ssrLoadModule('/src/features/agents/store/useMyAgentsStore.ts')).useMyAgentsStore
  sync = await vite.ssrLoadModule('/src/features/agent-builder/api/builderSync.ts')
  changelog = await vite.ssrLoadModule('/src/features/version-management/utils/changelog.ts')
  authStore = (await vite.ssrLoadModule('/src/features/auth/store/useAuthStore.ts')).useAuthStore
})

after(async () => {
  await vite.close()
})

const stats = { ratingAvg: null, reviewCount: 0, favoriteCount: 0, executionCount: 0 }
const pricing = { tier: 'free', priceAda: null, freeTrial: false, dailyLimit: null }

function managedAgent(overrides = {}) {
  return {
    id: A1,
    name: 'Research Helper',
    slug: 'research-helper',
    shortDescription: 'Summarises papers',
    fullDescription: 'Summarises research papers in plain language.',
    iconName: 'file-search',
    tags: ['research'],
    visibility: 'private',
    status: 'draft',
    category: { id: 'c-research', name: 'Research', slug: 'research' },
    owner: { id: 'u1', username: 'ada', fullName: 'Ada' },
    workspace: null,
    currentVersion: null,
    pricing,
    stats,
    config: { modelProvider: 'Gemini', modelVariant: 'Flash', systemInstructions: 'Be helpful and cite sources.' },
    permissions: { canEdit: true, canPublish: true, canDelete: true },
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-02T00:00:00.000Z',
    ...overrides,
  }
}

const meta = (n) => ({ page: 1, limit: 100, total: n, totalPages: 1 })

// ---------------------------------------------------------------------------
// API client
// ---------------------------------------------------------------------------

test('marketplace list works signed out and encodes filters as csv', async () => {
  authStore.setState({ accessToken: null })
  const calls = mockFetch({ 'GET /marketplace/agents': () => ok([], { meta: { page: 2, limit: 12, total: 0, totalPages: 0 } }) })
  const res = await api.marketplaceApi.list({
    page: 2,
    limit: 12,
    categories: ['coding', 'research'],
    tags: ['ai'],
    sort: 'rating',
    pricing: undefined,
  })
  assert.deepEqual(res.items, [])
  assert.equal(calls[0].headers.get('Authorization'), null)
  const qs = new URLSearchParams(calls[0].search)
  assert.equal(qs.get('category'), 'coding,research')
  assert.equal(qs.get('tags'), 'ai')
  assert.equal(qs.get('sort'), 'rating')
  assert.equal(qs.has('pricing'), false)
})

test('publish failures keep details.missing and describeApiError lists them', async () => {
  authStore.setState({ accessToken: 'tok' })
  mockFetch({
    [`POST /agents/${A1}/publish`]: () =>
      fail(400, 'PUBLISH_REQUIREMENTS_NOT_MET', 'The agent is not ready to publish', {
        missing: ['category', 'tags (at least 1)'],
      }),
  })
  await assert.rejects(api.agentsApi.publish(A1), (err) => {
    assert.equal(err.code, 'PUBLISH_REQUIREMENTS_NOT_MET')
    assert.equal(
      api.describeApiError(err, 'x'),
      'The agent is not ready to publish. Missing: category, tags (at least 1)'
    )
    return true
  })
})

test('describeApiError reports secret fields and validation errors', () => {
  const secret = Object.assign(new Error('Secrets are not allowed'), { details: { field: 'config.apiKey' } })
  assert.equal(api.describeApiError(secret, 'x'), 'Secrets are not allowed (field: config.apiKey)')
  const v = Object.assign(new Error('Request validation failed'), { details: { fieldErrors: { name: ['Too short'] } } })
  assert.equal(api.describeApiError(v, 'x'), 'Request validation failed: name — Too short')
  assert.equal(api.describeApiError('nope', 'fallback'), 'fallback')
})

test('isLiveAgentId separates real UUIDs from demo slugs', () => {
  assert.equal(api.isLiveAgentId(A1), true)
  assert.equal(api.isLiveAgentId('codegen-pro'), false)
  assert.equal(api.isLiveAgentId(undefined), false)
})

// ---------------------------------------------------------------------------
// Adapters: no fabricated figures
// ---------------------------------------------------------------------------

test('marketplace cards keep a missing rating null and never claim verification', () => {
  const card = adapters.toCardAgent({
    ...managedAgent(),
    developer: { username: 'ada', fullName: 'Ada' },
    pricing: { ...pricing, tier: 'c402', priceAda: 2 },
  })
  assert.equal(card.rating, null)
  assert.equal(card.reviewCountLabel, 'No reviews yet')
  assert.equal(card.verified, false)
  assert.equal(card.isDemoData, false)
  assert.equal(card.pricingModel, 'Pay per use (C402)')
  assert.equal(card.iconName, 'file-search')
  assert.equal(adapters.reviewCountLabel(1), '1 review')
})

test('UI filters map to backend parameters', () => {
  assert.equal(adapters.toApiSort('highest-rated'), 'rating')
  assert.equal(adapters.toApiSort('newest'), 'newest')
  assert.equal(adapters.toApiPricing([]), undefined)
  assert.equal(adapters.toApiPricing(['Free']), 'free')
  assert.equal(adapters.toApiPricing(['Pay-per-use (C402)']), 'paid')
  assert.equal(adapters.toApiPricing(['Free', 'Pay-per-use (C402)']), undefined)
})

test('managed rows map status/visibility and flag untracked metrics', () => {
  const row = managed.toManagedRecord(
    managedAgent({ status: 'published', visibility: 'team', currentVersion: { id: V1, versionNumber: '1.2.0', publishedAt: null } })
  )
  assert.equal(row.status, 'Published')
  assert.equal(row.visibility, 'Team')
  assert.equal(row.version, 'v1.2.0')
  assert.equal(row.source, 'live')
  assert.equal(row.metricsAvailable, false)
  assert.equal(row.earningsAda, 0)
  assert.equal(row.usersLabel, '—')
  assert.equal(row.model, 'Gemini · Flash')
})

test('detail merge: a draft seen only through the management API is not listed', () => {
  const d = detail.mergeAgentDetail(null, managedAgent())
  assert.equal(d.isListed, false)
  assert.equal(d.status, 'draft')
  assert.equal(d.permissions.canEdit, true)
  assert.deepEqual(d.ratingDistribution.map((r) => r.count), [0, 0, 0, 0, 0])
  assert.equal(detail.mergeAgentDetail(null, null), null)
})

// ---------------------------------------------------------------------------
// My Agents store
// ---------------------------------------------------------------------------

test('live mode loads from the API and never persists live rows', async () => {
  authStore.setState({ accessToken: 'tok' })
  mockFetch({ 'GET /agents': () => ok([managedAgent()], { meta: meta(1) }) })
  storage.clear()
  await myAgents.getState().loadLive()
  const s = myAgents.getState()
  assert.equal(s.mode, 'live')
  assert.equal(s.liveStatus, 'ready')
  assert.deepEqual(s.agents.map((a) => a.id), [A1])
  // A demo change persists demo rows only.
  myAgents.getState().updateAgentStatus(s.demoAgents[0].id, 'Archived')
  const persisted = storage.get('agentforge_my_agents_v1') ?? '[]'
  assert.equal(persisted.includes(A1), false)
  assert.equal(myAgents.getState().agents[0].id, A1, 'demo edits do not leak into live rows')
})

test('a rejected server action leaves the row unchanged and reports the reason', async () => {
  mockFetch({
    [`DELETE /agents/${A1}`]: () =>
      fail(409, 'AGENT_HAS_HISTORY', 'This agent has execution or payment history and cannot be deleted. Archive it instead.'),
  })
  const res = await myAgents.getState().runLiveAction(A1, 'delete')
  assert.equal(res.ok, false)
  assert.match(res.message, /Archive it instead/)
  assert.deepEqual(myAgents.getState().agents.map((a) => a.id), [A1])
})

test('server-confirmed actions update rows; bulk reports per-agent failures', async () => {
  mockFetch({
    [`POST /agents/${A1}/archive`]: () => ok({ agent: managedAgent({ status: 'archived' }) }),
  })
  const res = await myAgents.getState().runLiveAction(A1, 'archive')
  assert.equal(res.ok, true)
  assert.equal(myAgents.getState().agents[0].status, 'Archived')

  mockFetch({
    [`DELETE /agents/${A1}`]: () => ok({ deleted: true }),
    [`DELETE /agents/${A2}`]: () => fail(404, 'AGENT_NOT_FOUND', 'Agent not found'),
  })
  const bulk = await myAgents.getState().runLiveBulk([A1, A2], 'delete')
  assert.equal(bulk.succeeded, 1)
  assert.equal(bulk.failed.length, 1)
  assert.deepEqual(myAgents.getState().agents, [])
})

test('switching to demo shows the local catalogue; back to live refetches', async () => {
  myAgents.getState().setMode('demo')
  assert.ok(myAgents.getState().agents.length > 0)
  assert.ok(myAgents.getState().agents.every((a) => a.source !== 'live'))
  mockFetch({ 'GET /agents': () => ok([managedAgent()], { meta: meta(1) }) })
  myAgents.getState().setMode('live')
  await new Promise((r) => setTimeout(r, 0))
  assert.deepEqual(myAgents.getState().agents.map((a) => a.id), [A1])
})

// ---------------------------------------------------------------------------
// Creation studio sync
// ---------------------------------------------------------------------------

const categories = [
  { id: 'c-coding', name: 'Coding', slug: 'coding', description: null },
  { id: 'c-research', name: 'Research', slug: 'research', description: null },
]

function studioDraft(overrides = {}) {
  return {
    name: 'Code Buddy',
    shortDescription: 'Pairs with you on code',
    fullDescription: 'A coding assistant that explains and refactors code.',
    category: 'Coding',
    marketplaceCategory: 'Coding',
    iconKey: 'code',
    tags: ['code', ' refactor '],
    modelProvider: 'Gemini',
    modelVariant: 'Flash',
    temperature: 0.3,
    maxTokens: 2048,
    responseFormat: 'Markdown',
    personality: 'Precise & Concise',
    systemInstructions: 'You are a careful coding assistant.',
    knowledge: '  Our style guide prefers small functions.  ',
    starterPrompts: [' Explain this function ', '', 'Refactor this loop'],
    tools: [
      { id: 'calculator', name: 'Calculator', description: 'Exact arithmetic', example: '', iconName: 'calculator', tone: 'gold', enabled: true },
      { id: 'web_search', name: 'Web search', description: 'Search', example: '', iconName: 'globe', tone: 'sky', enabled: false },
    ],
    nodes: [{ id: 'n1', type: 'agentNode', position: { x: 1, y: 2 }, data: { kind: 'start', label: 'Start', subtitle: '' }, selected: true, measured: { width: 10 } }],
    edges: [{ id: 'e1', source: 'n1', target: 'n1', selected: true }],
    pricingTier: 'c402',
    priceAda: '1.5',
    freeTrialEnabled: false,
    dailyLimit: '',
    visibility: 'public',
    termsAccepted: true,
    ...overrides,
  }
}

test('draft maps to the API contract with category ids and clean graph', () => {
  const input = sync.draftToAgentInput(studioDraft(), categories)
  assert.equal(input.categoryId, 'c-coding')
  assert.deepEqual(input.tags, ['code', 'refactor'])
  assert.deepEqual(input.pricing, { tier: 'c402', priceAda: 1.5, freeTrial: false })
  assert.deepEqual(Object.keys(input.config.workflow.nodes[0]).sort(), ['data', 'id', 'position', 'type'])
  assert.deepEqual(input.config.workflow.edges[0], { id: 'e1', source: 'n1', target: 'n1' })
  assert.equal(sync.categoryIdFor('Other', categories), null)
  assert.equal(sync.draftToAgentInput(studioDraft({ pricingTier: 'free' }), categories).pricing.priceAda, undefined)
  // Notes are trimmed and empty starters dropped before saving.
  assert.equal(input.config.knowledge, 'Our style guide prefers small functions.')
  assert.deepEqual(input.config.starterPrompts, ['Explain this function', 'Refactor this loop'])
  // Every tool is sent with its on/off state and no free-text settings.
  assert.deepEqual(
    sync.draftToTools(studioDraft()).map((t) => [t.toolKey, t.isEnabled, t.config]),
    [['calculator', true, {}], ['web_search', false, {}]]
  )
})

test('server agent loads back into the studio', () => {
  const d = sync.agentToDraft(managedAgent({ pricing: { ...pricing, tier: 'c402', priceAda: 3, dailyLimit: 50 } }), [
    { toolKey: 'web-search', toolName: 'Web Search', description: null, isEnabled: true, config: { note: 'n' }, updatedAt: '' },
  ])
  assert.equal(d.name, 'Research Helper')
  assert.equal(d.category, 'Research')
  assert.equal(d.systemInstructions, 'Be helpful and cite sources.')
  assert.equal(d.priceAda, '3')
  assert.equal(d.dailyLimit, '50')
  // A tool saved under the older key counts as the tool that replaced it.
  assert.equal(d.tools.find((t) => t.id === 'web_search').enabled, true)
  assert.equal(d.tools.some((t) => t.id === 'web-search'), false)
  assert.ok(d.tools.filter((t) => t.id !== 'web_search').every((t) => !t.enabled))
  assert.equal(d.knowledge, '')
  assert.deepEqual(d.starterPrompts, [])
})

test('studio publish reuses a pending draft version and lists via /publish', async () => {
  authStore.setState({ accessToken: 'tok' })
  storage.clear()
  const calls = mockFetch({
    [`GET /agents/${A1}`]: () => ok({ agent: managedAgent({ visibility: 'public' }) }),
    [`PATCH /agents/${A1}`]: ({ body }) => ok({ agent: managedAgent({ ...body, visibility: 'public', category: categories[0] }) }),
    [`PUT /agents/${A1}/tools`]: () => ok({ tools: [] }),
    [`GET /agents/${A1}/versions`]: () =>
      ok([{ id: V1, versionNumber: '1.0.0', status: 'draft' }], { meta: meta(1) }),
    [`PATCH /agents/${A1}/versions/${V1}`]: () => ok({ version: { id: V1, versionNumber: '1.0.0', status: 'draft' } }),
    [`POST /agents/${A1}/publish`]: ({ body }) => {
      assert.equal(body.versionId, V1)
      return ok({ agent: managedAgent({ status: 'published' }) })
    },
  })
  const res = await sync.publishFromStudio(A1, studioDraft(), categories)
  assert.equal(res.versionNumber, '1.0.0')
  assert.equal(res.agent.status, 'published')
  assert.equal(calls.some((c) => c.method === 'POST' && c.path.endsWith('/versions')), false, 'no duplicate version')
  // Unchanged visibility is not re-sent (it is locked while published).
  const patch = JSON.parse(calls.find((c) => c.method === 'PATCH' && c.path === `/agents/${A1}`).body)
  assert.equal('visibility' in patch, false)
  assert.equal(storage.size, 0, 'nothing written to localStorage')
})

test('changelog lines parse into categorised entries', () => {
  assert.deepEqual(changelog.parseChangelogLines('Fixed: crash\n\n improved :  speed \nNew export'), [
    { category: 'Fixed', text: 'crash' },
    { category: 'Improved', text: 'speed' },
    { category: 'Added', text: 'New export' },
  ])
})
