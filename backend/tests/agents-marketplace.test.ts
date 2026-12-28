/**
 * Step 5: agent management, marketplace discovery, publishing, versions,
 * reviews and favourites — against the real test database.
 */
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import type { Server } from 'node:http'
import test, { after, before } from 'node:test'
import { dbPool } from '../src/config/database.js'

let server: Server
let baseUrl = ''
const createdUserIds: string[] = []
const createdTeamIds: string[] = []
let categories: { id: string; slug: string }[] = []
const RUN = crypto.randomBytes(3).toString('hex')
const PROMPT = `You are the run-${RUN} test agent. Keep this system prompt private.`

interface TestUser {
  userId: string
  email: string
  token: string
}

before(async () => {
  process.env.AUTH_RATE_LIMIT_MAX = '500'
  process.env.RATE_LIMIT_MAX = '10000'
  const { createApp } = await import('../src/app.js')
  server = createApp().listen(0)
  await new Promise<void>((resolve) => server.once('listening', () => resolve()))
  const addr = server.address()
  if (addr && typeof addr === 'object') baseUrl = `http://127.0.0.1:${addr.port}/api/v1`
  const owner = await newUser('catReader')
  categories = (await api('GET', '/agents/categories', owner)).json.data.categories
})

after(async () => {
  if (createdUserIds.length) {
    await dbPool.query('DELETE FROM executions WHERE user_id = ANY($1::uuid[])', [createdUserIds]).catch(() => undefined)
    await dbPool.query('DELETE FROM agents WHERE owner_id = ANY($1::uuid[])', [createdUserIds])
  }
  for (const teamId of createdTeamIds) {
    await dbPool.query('UPDATE audit_logs SET team_id = NULL WHERE team_id = $1', [teamId]).catch(() => undefined)
    await dbPool.query('DELETE FROM teams WHERE id = $1', [teamId]).catch(() => undefined)
  }
  for (const userId of createdUserIds) {
    await dbPool.query('DELETE FROM audit_logs WHERE actor_user_id = $1', [userId]).catch(() => undefined)
    await dbPool.query('DELETE FROM security_events WHERE user_id = $1', [userId]).catch(() => undefined)
    await dbPool.query('DELETE FROM users WHERE id = $1', [userId]).catch(() => undefined)
  }
  await new Promise<void>((resolve) => server.close(() => resolve()))
  await dbPool.end()
})

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

async function api(method: string, path: string, user: TestUser | null, body?: unknown) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(user ? { Authorization: `Bearer ${user.token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  return { status: res.status, json: (await res.json().catch(() => null)) as any }
}

async function newUser(label: string, { verified = true } = {}): Promise<TestUser> {
  const suffix = crypto.randomBytes(4).toString('hex')
  const email = `${label}_${suffix}@example.invalid`
  const password = 'AgentTest123!'
  const reg = await api('POST', '/auth/register', null, {
    fullName: `Agent ${label}`,
    username: `${label}_${suffix}`.slice(0, 40),
    email,
    password,
    passwordConfirmation: password,
  })
  assert.equal(reg.status, 201, JSON.stringify(reg.json))
  const userId = reg.json.data.user.id as string
  createdUserIds.push(userId)
  if (verified) await dbPool.query('UPDATE users SET email_verified = TRUE WHERE id = $1', [userId])
  const login = await api('POST', '/auth/login', null, { identifier: email, password })
  assert.equal(login.status, 200)
  return { userId, email, token: login.json.data.accessToken }
}

async function newTeam(owner: TestUser): Promise<string> {
  const res = await api('POST', '/teams', owner, { name: `Agents ${RUN}` })
  assert.equal(res.status, 201)
  createdTeamIds.push(res.json.data.team.id)
  return res.json.data.team.id
}

async function addToTeam(owner: TestUser, teamId: string, user: TestUser, role: string) {
  const inv = await api('POST', `/teams/${teamId}/invitations`, owner, { email: user.email, role })
  assert.equal(inv.status, 201, JSON.stringify(inv.json))
  const token = new URLSearchParams(String(inv.json.data.devMailPreview.previewPath).split('?')[1]).get('token')
  const acc = await api('POST', `/invitations/${inv.json.data.invitation.id}/accept`, user, { token })
  assert.equal(acc.status, 200, JSON.stringify(acc.json))
}

async function newWorkspace(owner: TestUser, teamId: string): Promise<string> {
  const res = await api('POST', '/workspaces', owner, { teamId, name: `WS ${RUN}` })
  assert.equal(res.status, 201)
  return res.json.data.workspace.id
}

async function seat(owner: TestUser, workspaceId: string, user: TestUser, role: string) {
  const res = await api('POST', `/workspaces/${workspaceId}/members`, owner, { userId: user.userId, role })
  assert.equal(res.status, 201, JSON.stringify(res.json))
}

const category = (slug = 'coding') => categories.find((c) => c.slug === slug)!.id

/** Body for an agent that satisfies every publish requirement. */
function readyBody(name: string, extra: Record<string, unknown> = {}) {
  return {
    name,
    shortDescription: `Short description for ${name}`,
    fullDescription: `A longer description of ${name} used in tests.`,
    categoryId: category(),
    tags: ['Testing', `tag-${RUN}`],
    visibility: 'public',
    config: { modelProvider: 'Gemini', modelVariant: 'Gemini 2.5 Flash', temperature: 0.2, systemInstructions: PROMPT },
    pricing: { tier: 'free' },
    ...extra,
  }
}

async function createAgent(user: TestUser, body: Record<string, unknown>) {
  const res = await api('POST', '/agents', user, body)
  assert.equal(res.status, 201, JSON.stringify(res.json))
  return res.json.data.agent
}

/** Creates a ready agent with one draft version and publishes it. */
async function publishedAgent(user: TestUser, name: string, extra: Record<string, unknown> = {}) {
  const agent = await createAgent(user, readyBody(name, extra))
  assert.equal((await api('POST', `/agents/${agent.id}/versions`, user, {})).status, 201)
  const pub = await api('POST', `/agents/${agent.id}/publish`, user, {})
  assert.equal(pub.status, 200, JSON.stringify(pub.json))
  return pub.json.data.agent
}

const marketIds = async (query: string) =>
  (await api('GET', `/marketplace/agents?${query}`, null)).json.data.map((a: { id: string }) => a.id) as string[]

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

test('Agents: create, read, update, tools, duplicate, archive and delete', async () => {
  const owner = await newUser('life')
  assert.equal((await api('GET', '/agents', null)).status, 401)
  assert.equal((await api('POST', '/agents', null, { name: 'x' })).status, 401)

  // Invalid payloads
  const bad = [
    [{ shortDescription: 'no name' }, 'VALIDATION_ERROR'],
    [{ name: 'Ok name', shortDescription: 'x', unexpected: true }, 'VALIDATION_ERROR'],
    [{ name: 'Ok name', shortDescription: 'x', visibility: 'everyone' }, 'VALIDATION_ERROR'],
    [{ name: 'Ok name', shortDescription: 'x', tags: Array.from({ length: 11 }, (_, i) => `t${i}`) }, 'VALIDATION_ERROR'],
    [{ name: 'Ok name', shortDescription: 'x', config: { temperature: 9 } }, 'VALIDATION_ERROR'],
    [{ name: 'Ok name', shortDescription: 'x', visibility: 'team' }, 'TEAM_VISIBILITY_REQUIRES_WORKSPACE'],
    [{ name: 'Ok name', shortDescription: 'x', categoryId: crypto.randomUUID() }, 'CATEGORY_NOT_FOUND'],
    [{ name: 'Ok name', shortDescription: 'x', config: { systemInstructions: 'use key sk-abcdefghijklmnopqrstuvwx' } }, 'SECRET_NOT_ALLOWED'],
    [{ name: 'Ok name', shortDescription: 'x', config: { workflow: { nodes: [{ apiKey: 'abc123' }], edges: [] } } }, 'SECRET_NOT_ALLOWED'],
  ] as const
  for (const [body, code] of bad) {
    const res = await api('POST', '/agents', owner, body)
    assert.equal(res.status, 400, JSON.stringify(body))
    assert.equal(res.json.error.code, code, JSON.stringify(body))
  }

  const agent = await createAgent(owner, readyBody(`Life ${RUN}`))
  assert.equal(agent.status, 'draft')
  assert.equal(agent.visibility, 'public')
  assert.equal(agent.workspace, null)
  assert.equal(agent.config.systemInstructions, PROMPT)
  assert.deepEqual(agent.permissions, { canEdit: true, canPublish: true, canDelete: true })
  assert.deepEqual(agent.stats, { ratingAvg: null, reviewCount: 0, favoriteCount: 0, executionCount: 0 })

  assert.equal((await api('GET', `/agents/${agent.id}`, owner)).json.data.agent.name, `Life ${RUN}`)
  const mine = await api('GET', '/agents?scope=mine&search=Life', owner)
  assert.ok(mine.json.data.some((a: { id: string }) => a.id === agent.id))
  assert.equal(typeof mine.json.meta.total, 'number')

  const upd = await api('PATCH', `/agents/${agent.id}`, owner, { name: `Life 2 ${RUN}`, tags: ['A', 'a', 'B'] })
  assert.equal(upd.status, 200)
  assert.deepEqual(upd.json.data.agent.tags, ['a', 'B'], 'tags are de-duplicated case-insensitively')
  assert.equal((await api('PATCH', `/agents/${agent.id}`, owner, {})).status, 400)

  // Tools: replace semantics, secrets rejected
  const tools = await api('PUT', `/agents/${agent.id}/tools`, owner, {
    tools: [
      { toolKey: 'web-search', toolName: 'Web Search', isEnabled: true, config: { region: 'eu' } },
      { toolKey: 'calculator', toolName: 'Calculator', isEnabled: false },
    ],
  })
  assert.equal(tools.status, 200)
  assert.equal(tools.json.data.tools.length, 2)
  const replaced = await api('PUT', `/agents/${agent.id}/tools`, owner, {
    tools: [{ toolKey: 'web-search', toolName: 'Web Search v2', isEnabled: true }],
  })
  assert.deepEqual(replaced.json.data.tools.map((t: { toolName: string }) => t.toolName), ['Web Search v2'])
  const secretTool = await api('PUT', `/agents/${agent.id}/tools`, owner, {
    tools: [{ toolKey: 'db', toolName: 'DB', config: { password: 'hunter2' } }],
  })
  assert.equal(secretTool.json.error.code, 'SECRET_NOT_ALLOWED')
  assert.equal((await api('PUT', `/agents/${agent.id}/tools`, owner, {
    tools: [{ toolKey: 'a', toolName: 'A' }, { toolKey: 'a', toolName: 'A2' }],
  })).status, 400)

  // Duplicate: private draft copy with tools, no stats
  const dup = await api('POST', `/agents/${agent.id}/duplicate`, owner, {})
  assert.equal(dup.status, 201)
  const copy = dup.json.data.agent
  assert.notEqual(copy.id, agent.id)
  assert.equal(copy.name, `Life 2 ${RUN} (Copy)`)
  assert.equal(copy.status, 'draft')
  assert.equal(copy.visibility, 'private')
  assert.equal((await api('GET', `/agents/${copy.id}/tools`, owner)).json.data.tools.length, 1)

  // Archive: read-only afterwards, recorded in history
  const arch = await api('POST', `/agents/${agent.id}/archive`, owner, { notes: 'retired' })
  assert.equal(arch.json.data.agent.status, 'archived')
  assert.equal((await api('PATCH', `/agents/${agent.id}`, owner, { name: 'Nope' })).json.error.code, 'AGENT_ARCHIVED')
  assert.equal((await api('POST', `/agents/${agent.id}/archive`, owner, {})).status, 409)
  const hist = await api('GET', `/agents/${agent.id}/publishing-history`, owner)
  assert.equal(hist.json.data.records[0].action, 'archived')
  assert.equal(hist.json.data.records[0].notes, 'retired')

  // Delete
  assert.equal((await api('DELETE', `/agents/${agent.id}`, owner)).status, 200)
  assert.equal((await api('GET', `/agents/${agent.id}`, owner)).status, 404)

  // Execution history blocks deletion
  await dbPool.query('INSERT INTO executions (agent_id, user_id) VALUES ($1, $2)', [copy.id, owner.userId])
  const blocked = await api('DELETE', `/agents/${copy.id}`, owner)
  assert.equal(blocked.status, 409)
  assert.equal(blocked.json.error.code, 'AGENT_HAS_HISTORY')
  await dbPool.query('DELETE FROM executions WHERE agent_id = $1', [copy.id])

  // Published agents must be unpublished/archived first
  const live = await publishedAgent(owner, `Live ${RUN}`)
  assert.equal((await api('DELETE', `/agents/${live.id}`, owner)).json.error.code, 'AGENT_PUBLISHED')
})

// ---------------------------------------------------------------------------
// Authorization
// ---------------------------------------------------------------------------

test('Agents: owner, team roles, cross-user and cross-team access', async () => {
  const teamOwner = await newUser('tOwner')
  const dev = await newUser('tDev')
  const dev2 = await newUser('tDev2')
  const viewer = await newUser('tViewer')
  const outsider = await newUser('tOut')
  const otherAdmin = await newUser('tOther')
  const team = await newTeam(teamOwner)
  const ws = await newWorkspace(teamOwner, team)
  for (const [u, role] of [[dev, 'Developer'], [dev2, 'Developer'], [viewer, 'Viewer']] as const) {
    await addToTeam(teamOwner, team, u, role)
    await seat(teamOwner, ws, u, role)
  }
  const otherTeam = await newTeam(otherAdmin)

  const teamAgent = await createAgent(dev, { ...readyBody(`Team ${RUN}`), visibility: 'team', workspaceId: ws })
  assert.equal(teamAgent.workspace.id, ws)
  assert.equal(teamAgent.workspace.teamId, team)
  const privateAgent = await createAgent(dev, { name: `Private ${RUN}`, shortDescription: 'private one', visibility: 'private', workspaceId: ws, config: { systemInstructions: PROMPT } })
  const personal = await createAgent(outsider, { name: `Personal ${RUN}`, shortDescription: 'mine only' })

  // Team members can see team agents, read-only, without configuration
  const asViewer = await api('GET', `/agents/${teamAgent.id}`, viewer)
  assert.equal(asViewer.status, 200)
  assert.equal(asViewer.json.data.agent.config, null)
  assert.deepEqual(asViewer.json.data.agent.permissions, { canEdit: false, canPublish: false, canDelete: false })
  assert.equal((await api('PATCH', `/agents/${teamAgent.id}`, viewer, { name: 'hijack' })).json.error.code, 'AGENT_FORBIDDEN')
  assert.equal((await api('PATCH', `/agents/${teamAgent.id}`, dev2, { name: 'hijack' })).json.error.code, 'AGENT_FORBIDDEN')
  assert.equal((await api('DELETE', `/agents/${teamAgent.id}`, dev2)).status, 403)
  assert.equal((await api('POST', `/agents/${teamAgent.id}/duplicate`, viewer, {})).status, 403)
  // Viewer role lacks agents:write
  const viewerCreate = await api('POST', '/agents', viewer, { name: 'V agent', shortDescription: 'x', workspaceId: ws })
  assert.equal(viewerCreate.json.error.code, 'AGENT_FORBIDDEN')

  // Private team agent: creator and workspace Owner/Admin only
  assert.equal((await api('GET', `/agents/${privateAgent.id}`, dev2)).status, 404)
  assert.equal((await api('GET', `/agents/${privateAgent.id}`, teamOwner)).status, 200)
  const dev2List = (await api('GET', '/agents', dev2)).json.data.map((a: { id: string }) => a.id)
  assert.ok(dev2List.includes(teamAgent.id) && !dev2List.includes(privateAgent.id))

  // Team Owner manages any team agent
  assert.equal((await api('PATCH', `/agents/${teamAgent.id}`, teamOwner, { shortDescription: 'Edited by the team owner' })).status, 200)

  // Outsiders and other teams: invisible (404), cannot create in the workspace
  for (const u of [outsider, otherAdmin]) {
    assert.equal((await api('GET', `/agents/${teamAgent.id}`, u)).status, 404)
    assert.equal((await api('PATCH', `/agents/${teamAgent.id}`, u, { name: 'Renamed by outsider' })).status, 404)
    assert.equal((await api('GET', `/agents/${teamAgent.id}/versions`, u)).status, 404)
    assert.equal((await api('POST', `/agents/${teamAgent.id}/publish`, u, {})).status, 404)
  }
  assert.equal((await api('POST', '/agents', outsider, { name: 'Sneak', shortDescription: 'x', workspaceId: ws })).json.error.code, 'WORKSPACE_FORBIDDEN')
  assert.equal(otherTeam.length > 0, true)

  // Cross-user: guessing another user's agent id gets nothing
  assert.equal((await api('GET', `/agents/${personal.id}`, dev)).status, 404)
  assert.equal((await api('DELETE', `/agents/${personal.id}`, dev)).status, 404)
  assert.equal((await api('PUT', `/agents/${personal.id}/tools`, dev, { tools: [] })).status, 404)
  assert.equal((await api('GET', `/agents/${personal.id}`, outsider)).status, 200)

  // A creator who is suspended from the team loses the team agent
  const devMember = await dbPool.query('SELECT id FROM team_members WHERE team_id = $1 AND user_id = $2', [team, dev.userId])
  assert.equal((await api('PATCH', `/teams/${team}/members/${devMember.rows[0].id}`, teamOwner, { membershipStatus: 'suspended' })).status, 200)
  assert.equal((await api('GET', `/agents/${teamAgent.id}`, dev)).status, 404)
  assert.equal((await api('PATCH', `/agents/${teamAgent.id}`, dev, { name: 'mine again' })).status, 404)
})

// ---------------------------------------------------------------------------
// Marketplace
// ---------------------------------------------------------------------------

test('Marketplace: only published public agents, filters, stable pagination, no private data', async () => {
  const owner = await newUser('mkt')
  const token = `mk${RUN}`
  const team = await newTeam(owner)
  const ws = await newWorkspace(owner, team)

  const listed = await publishedAgent(owner, `${token} Listed`)
  const draft = await createAgent(owner, readyBody(`${token} Draft`))
  const teamOnly = await publishedAgent(owner, `${token} TeamOnly`, { visibility: 'team', workspaceId: ws })
  const unlisted = await publishedAgent(owner, `${token} Unlisted`, { visibility: 'unlisted' })
  const archived = await publishedAgent(owner, `${token} Archived`)
  await api('POST', `/agents/${archived.id}/archive`, owner, {})
  const research = await publishedAgent(owner, `${token} Research`, {
    categoryId: category('research'),
    tags: [`only-${RUN}`],
    pricing: { tier: 'c402', priceAda: 2 },
  })

  const found = await marketIds(`search=${token}&limit=50`)
  assert.deepEqual(new Set(found), new Set([listed.id, research.id]), 'draft, team, unlisted and archived are excluded')

  // Search on description, category, tag and pricing filters
  assert.deepEqual(await marketIds(`search=${token}&category=research`), [research.id])
  assert.deepEqual(await marketIds(`search=${token}&tags=only-${RUN}`), [research.id])
  assert.deepEqual(await marketIds(`search=${token}&pricing=paid`), [research.id])
  assert.deepEqual(await marketIds(`search=${token}&pricing=free`), [listed.id])
  const empty = await api('GET', `/marketplace/agents?search=${token}-nothing`, null)
  assert.equal(empty.status, 200)
  assert.deepEqual(empty.json.data, [])
  assert.equal(empty.json.meta.total, 0)
  assert.equal((await api('GET', '/marketplace/agents?sort=random', null)).status, 400)

  // Details: public & unlisted only, never configuration
  const detail = await api('GET', `/marketplace/agents/${listed.id}`, null)
  assert.equal(detail.status, 200)
  assert.equal(detail.json.data.agent.isFavorite, false)
  assert.equal(detail.json.data.agent.ratingDistribution.length, 5)
  assert.equal(detail.json.data.agent.releases[0].versionNumber, '1.0.0')
  assert.equal((await api('GET', `/marketplace/agents/${unlisted.id}`, null)).status, 200)
  for (const hidden of [draft, teamOnly, archived]) {
    assert.equal((await api('GET', `/marketplace/agents/${hidden.id}`, null)).status, 404)
    assert.equal((await api('GET', `/marketplace/agents/${hidden.id}`, owner)).status, 404)
  }
  const listing = JSON.stringify((await api('GET', `/marketplace/agents?search=${token}`, null)).json)
  for (const text of [listing, JSON.stringify(detail.json)]) {
    assert.ok(!text.includes(PROMPT), 'system prompt must not leak')
    for (const key of ['"config"', 'systemPrompt', 'systemInstructions', 'modelConfig', 'model_config', 'workflowSnapshot', '"owner"']) {
      assert.ok(!text.includes(key), `marketplace exposes ${key}`)
    }
  }

  // Categories with real counts
  const cats = (await api('GET', '/marketplace/categories', null)).json.data.categories
  assert.ok(cats.find((c: { slug: string; agentCount: number }) => c.slug === 'research').agentCount >= 1)

  // Stable pagination over identical timestamps-ish rows, every sort
  const pageToken = `pg${RUN}`
  for (let i = 0; i < 5; i++) await publishedAgent(owner, `${pageToken} ${i}`)
  for (const sort of ['newest', 'popular', 'rating', 'name']) {
    const seen: string[] = []
    for (let page = 1; page <= 3; page++) {
      const res = await api('GET', `/marketplace/agents?search=${pageToken}&sort=${sort}&limit=2&page=${page}`, null)
      assert.equal(res.json.meta.total, 5)
      seen.push(...res.json.data.map((a: { id: string }) => a.id))
    }
    assert.equal(seen.length, 5, sort)
    assert.equal(new Set(seen).size, 5, `no duplicates across pages (${sort})`)
  }

  // Unpublishing removes it from discovery
  assert.equal((await api('POST', `/agents/${listed.id}/unpublish`, owner, {})).status, 200)
  assert.ok(!(await marketIds(`search=${token}`)).includes(listed.id))
  assert.equal((await api('GET', `/marketplace/agents/${listed.id}`, null)).status, 404)
})

// ---------------------------------------------------------------------------
// Publishing
// ---------------------------------------------------------------------------

test('Publishing: requirements, authorization, history and transaction consistency', async () => {
  const owner = await newUser('pubOwner')
  const collab = await newUser('pubCollab')
  const dev2 = await newUser('pubDev2')
  const team = await newTeam(owner)
  const ws = await newWorkspace(owner, team)
  await addToTeam(owner, team, collab, 'Collaborator')
  await seat(owner, ws, collab, 'Collaborator')
  await addToTeam(owner, team, dev2, 'Developer')
  await seat(owner, ws, dev2, 'Developer')

  // Missing requirements
  const bare = await createAgent(owner, { name: 'Bare', shortDescription: 'short' })
  const notReady = await api('POST', `/agents/${bare.id}/publish`, owner, {})
  assert.equal(notReady.status, 400)
  assert.equal(notReady.json.error.code, 'PUBLISH_REQUIREMENTS_NOT_MET')
  const missing: string[] = notReady.json.error.details.missing
  for (const m of ['shortDescription', 'fullDescription', 'category', 'tags', 'visibility', 'version']) {
    assert.ok(missing.some((x) => x.startsWith(m)), `missing ${m}: ${missing}`)
  }
  assert.equal((await api('GET', `/agents/${bare.id}`, owner)).json.data.agent.status, 'draft')
  // A version without a usable system prompt is still not enough
  const weak = await createAgent(owner, readyBody('Weak', { config: { systemInstructions: 'too short' } }))
  await api('POST', `/agents/${weak.id}/versions`, owner, {})
  const weakPub = await api('POST', `/agents/${weak.id}/publish`, owner, {})
  assert.ok(weakPub.json.error.details.missing.some((m: string) => m.startsWith('version systemPrompt')))

  // Collaborators can write but not publish; other developers cannot publish others' agents
  const collabAgent = await createAgent(collab, { ...readyBody('Collab agent'), visibility: 'team', workspaceId: ws })
  await api('POST', `/agents/${collabAgent.id}/versions`, collab, {})
  assert.equal((await api('POST', `/agents/${collabAgent.id}/publish`, collab, {})).json.error.code, 'AGENT_FORBIDDEN')
  assert.equal((await api('POST', `/agents/${collabAgent.id}/publish`, dev2, {})).status, 403)
  assert.equal((await api('GET', `/agents/${collabAgent.id}/publishing-history`, dev2)).status, 403)
  // ...but the team Owner can
  assert.equal((await api('POST', `/agents/${collabAgent.id}/publish`, owner, {})).status, 200)

  // Happy path
  const agent = await createAgent(owner, readyBody(`Pub ${RUN}`))
  const v1 = (await api('POST', `/agents/${agent.id}/versions`, owner, { title: 'First' })).json.data.version
  const pub = await api('POST', `/agents/${agent.id}/publish`, owner, { notes: 'launch' })
  assert.equal(pub.status, 200)
  assert.match(pub.json.message, /does not deploy/)
  assert.equal(pub.json.data.agent.status, 'published')
  assert.equal(pub.json.data.agent.currentVersion.id, v1.id)
  assert.equal((await api('GET', `/agents/${agent.id}/versions/${v1.id}`, owner)).json.data.version.status, 'published')
  assert.equal((await api('POST', `/agents/${agent.id}/publish`, owner, {})).json.error.code, 'AGENT_ALREADY_PUBLISHED')
  assert.equal(
    (await api('PATCH', `/agents/${agent.id}`, owner, { visibility: 'private' })).json.error.code,
    'AGENT_PUBLISHED_VISIBILITY_LOCKED'
  )

  // Unpublish
  const unpub = await api('POST', `/agents/${agent.id}/unpublish`, owner, { notes: 'pause' })
  assert.equal(unpub.json.data.agent.status, 'unpublished')
  assert.equal((await api('POST', `/agents/${agent.id}/unpublish`, owner, {})).json.error.code, 'AGENT_NOT_PUBLISHED')

  // A failed publish changes nothing: archived version -> 409, no new record
  const v2 = (await api('POST', `/agents/${agent.id}/versions`, owner, {})).json.data.version
  await api('PATCH', `/agents/${agent.id}/versions/${v2.id}`, owner, { status: 'archived' })
  const historyBefore = (await api('GET', `/agents/${agent.id}/publishing-history`, owner)).json.meta.total
  const badPub = await api('POST', `/agents/${agent.id}/publish`, owner, { versionId: v2.id })
  assert.equal(badPub.json.error.code, 'VERSION_NOT_PUBLISHABLE')
  const after = await api('GET', `/agents/${agent.id}/publishing-history`, owner)
  assert.equal(after.json.meta.total, historyBefore)
  assert.equal(after.json.data.status, 'unpublished')
  assert.deepEqual(after.json.data.records.map((r: { action: string }) => r.action), ['unpublished', 'published'])
  assert.equal(after.json.data.records[1].version.versionNumber, '1.0.0')

  // Concurrent publishes: exactly one wins, one record
  const results = await Promise.all([1, 2, 3].map(() => api('POST', `/agents/${agent.id}/publish`, owner, {})))
  const statuses = results.map((r) => r.status).sort()
  assert.deepEqual(statuses, [200, 409, 409], String(statuses))
  const records = await dbPool.query(
    `SELECT COUNT(*)::int AS n FROM agent_publishing_records WHERE agent_id = $1 AND action = 'published'`,
    [agent.id]
  )
  assert.equal(records.rows[0].n, 2)
  const audits = await dbPool.query(`SELECT COUNT(*)::int AS n FROM audit_logs WHERE resource_id = $1 AND action = 'agent.published'`, [agent.id])
  assert.equal(audits.rows[0].n, 2)
})

// ---------------------------------------------------------------------------
// Versions
// ---------------------------------------------------------------------------

test('Versions: creation, duplicates, ownership, immutability and rollback', async () => {
  const owner = await newUser('verOwner')
  const stranger = await newUser('verStranger')
  const viewer = await newUser('verViewer')
  const team = await newTeam(owner)
  const ws = await newWorkspace(owner, team)
  await addToTeam(owner, team, viewer, 'Viewer')
  await seat(owner, ws, viewer, 'Viewer')

  const agent = await createAgent(owner, { ...readyBody(`Ver ${RUN}`), visibility: 'team', workspaceId: ws })
  const other = await createAgent(owner, readyBody(`Other ${RUN}`))

  const v1 = (await api('POST', `/agents/${agent.id}/versions`, owner, { title: 'Initial', changelogEntries: [{ category: 'Added', text: 'Everything' }] })).json.data.version
  assert.equal(v1.versionNumber, '1.0.0')
  assert.equal(v1.status, 'draft')
  assert.equal(v1.snapshot.systemPrompt, PROMPT, 'snapshot taken from the working config')
  assert.equal(v1.snapshot.modelConfig.modelVariant, 'Gemini 2.5 Flash')
  assert.equal(v1.createdBy.id, owner.userId)
  const auto = (await api('POST', `/agents/${agent.id}/versions`, owner, {})).json.data.version
  assert.equal(auto.versionNumber, '1.0.1')
  const explicit = await api('POST', `/agents/${agent.id}/versions`, owner, { versionNumber: 'v2.0.0', systemPrompt: `${PROMPT} v2` })
  assert.equal(explicit.json.data.version.versionNumber, '2.0.0')
  const v2 = explicit.json.data.version
  const dupe = await api('POST', `/agents/${agent.id}/versions`, owner, { versionNumber: '2.0.0' })
  assert.equal(dupe.status, 409)
  assert.equal(dupe.json.error.code, 'VERSION_EXISTS')
  assert.equal((await api('POST', `/agents/${agent.id}/versions`, owner, { versionNumber: 'two' })).status, 400)
  assert.equal((await api('POST', `/agents/${agent.id}/versions`, owner, { modelConfig: { apiKey: 'abc' } })).json.error.code, 'SECRET_NOT_ALLOWED')

  // Ownership: a version is only reachable under its own agent, by allowed users
  assert.equal((await api('GET', `/agents/${other.id}/versions/${v1.id}`, owner)).status, 404)
  assert.equal((await api('GET', `/agents/${agent.id}/versions/${v1.id}`, stranger)).status, 404)
  assert.equal((await api('POST', `/agents/${agent.id}/versions`, stranger, {})).status, 404)
  assert.equal((await api('POST', `/agents/${agent.id}/versions`, viewer, {})).status, 403)

  // Drafts are editable; publish makes current
  assert.equal((await api('PATCH', `/agents/${agent.id}/versions/${v1.id}`, owner, { title: 'Initial release' })).json.data.version.title, 'Initial release')
  const p1 = await api('POST', `/agents/${agent.id}/versions/${v1.id}/publish`, owner, {})
  assert.equal(p1.json.data.version.status, 'published')
  assert.equal(p1.json.data.version.isCurrent, true)
  assert.equal((await api('GET', `/agents/${agent.id}`, owner)).json.data.agent.status, 'draft', 'version publish does not publish the agent')
  const immut = await api('PATCH', `/agents/${agent.id}/versions/${v1.id}`, owner, { systemPrompt: 'rewrite history please' })
  assert.equal(immut.status, 409)
  assert.equal(immut.json.error.code, 'VERSION_IMMUTABLE')
  assert.equal((await api('POST', `/agents/${agent.id}/versions/${v1.id}/publish`, owner, {})).json.error.code, 'VERSION_ALREADY_PUBLISHED')
  assert.equal((await api('PATCH', `/agents/${agent.id}/versions/${v1.id}`, owner, { status: 'archived' })).json.error.code, 'VERSION_IS_CURRENT')

  // Viewers see released versions only and never snapshots
  const viewerList = await api('GET', `/agents/${agent.id}/versions`, viewer)
  assert.deepEqual(viewerList.json.data.map((v: { id: string }) => v.id), [v1.id])
  assert.equal(viewerList.json.data[0].snapshot, null)
  assert.equal((await api('GET', `/agents/${agent.id}/versions/${auto.id}`, viewer)).status, 404)

  // Publishing v2 archives v1
  await api('POST', `/agents/${agent.id}/versions/${v2.id}/publish`, owner, {})
  assert.equal((await api('GET', `/agents/${agent.id}/versions/${v1.id}`, owner)).json.data.version.status, 'archived')

  // Rollback to v1 creates a new published version copying v1's snapshot
  assert.equal((await api('POST', `/agents/${agent.id}/versions/${auto.id}/rollback`, owner, {})).json.error.code, 'VERSION_NEVER_RELEASED')
  assert.equal((await api('POST', `/agents/${agent.id}/versions/${v2.id}/rollback`, owner, {})).json.error.code, 'VERSION_IS_CURRENT')
  const rb = await api('POST', `/agents/${agent.id}/versions/${v1.id}/rollback`, owner, { notes: 'v2 regressed' })
  assert.equal(rb.status, 201)
  const restored = rb.json.data.version
  assert.equal(restored.versionNumber, '2.0.1')
  assert.equal(restored.status, 'published')
  assert.equal(restored.isCurrent, true)
  assert.equal(restored.sourceVersion.id, v1.id)
  assert.equal(restored.snapshot.systemPrompt, PROMPT)
  const v1After = (await api('GET', `/agents/${agent.id}/versions/${v1.id}`, owner)).json.data.version
  assert.equal(v1After.status, 'archived')
  assert.equal(v1After.title, 'Initial release', 'history is not rewritten')
  assert.equal((await api('GET', `/agents/${agent.id}/versions/${v2.id}`, owner)).json.data.version.status, 'archived')
  const hist = (await api('GET', `/agents/${agent.id}/publishing-history`, owner)).json.data.records
  assert.equal(hist[0].action, 'rolled_back')
  assert.match(hist[0].notes, /v1\.0\.0 as v2\.0\.1: v2 regressed/)
  const total = (await api('GET', `/agents/${agent.id}/versions`, owner)).json.meta.total
  assert.equal(total, 4)
})

// ---------------------------------------------------------------------------
// Reviews & favourites
// ---------------------------------------------------------------------------

test('Reviews and favourites: validation, ownership, aggregation and duplicates', async () => {
  const owner = await newUser('revOwner')
  const u1 = await newUser('rev1')
  const u2 = await newUser('rev2')
  const unverified = await newUser('revUnverified', { verified: false })
  const agent = await publishedAgent(owner, `Rev ${RUN}`)
  const draft = await createAgent(owner, readyBody(`RevDraft ${RUN}`))

  assert.equal((await api('POST', `/agents/${agent.id}/reviews`, null, { rating: 5 })).status, 401)
  assert.equal((await api('POST', `/agents/${agent.id}/reviews`, owner, { rating: 5 })).json.error.code, 'SELF_REVIEW_FORBIDDEN')
  assert.equal((await api('POST', `/agents/${agent.id}/reviews`, unverified, { rating: 5 })).json.error.code, 'EMAIL_NOT_VERIFIED')
  assert.equal((await api('POST', `/agents/${draft.id}/reviews`, u1, { rating: 5 })).status, 404)
  for (const rating of [0, 6, 4.5]) {
    assert.equal((await api('POST', `/agents/${agent.id}/reviews`, u1, { rating })).status, 400)
  }

  const r1 = await api('POST', `/agents/${agent.id}/reviews`, u1, { rating: 5, title: 'Great', comment: 'Works well' })
  assert.equal(r1.status, 201)
  assert.equal(r1.json.data.review.isMine, true)
  const r2 = await api('POST', `/agents/${agent.id}/reviews`, u2, { rating: 2 })
  assert.deepEqual(r2.json.data.stats, { ratingAvg: 3.5, reviewCount: 2 })
  const dup = await api('POST', `/agents/${agent.id}/reviews`, u1, { rating: 1 })
  assert.equal(dup.status, 409)
  assert.equal(dup.json.error.code, 'REVIEW_EXISTS')

  const reviewId = r1.json.data.review.id
  assert.equal((await api('PATCH', `/agents/${agent.id}/reviews/${reviewId}`, u2, { rating: 1 })).json.error.code, 'REVIEW_FORBIDDEN')
  assert.equal((await api('DELETE', `/agents/${agent.id}/reviews/${reviewId}`, u2)).status, 403)
  assert.equal((await api('DELETE', `/agents/${agent.id}/reviews/${reviewId}`, owner)).status, 403, 'agent owners cannot remove reviews')
  assert.equal((await api('PATCH', `/agents/${agent.id}/reviews/${reviewId}`, u1, { rating: 3 })).json.data.stats.ratingAvg, 2.5)

  const detail = (await api('GET', `/marketplace/agents/${agent.id}`, u1)).json.data.agent
  assert.equal(detail.stats.ratingAvg, 2.5)
  assert.equal(detail.stats.reviewCount, 2)
  assert.deepEqual(
    detail.ratingDistribution.filter((d: { count: number }) => d.count > 0),
    [{ stars: 3, count: 1 }, { stars: 2, count: 1 }]
  )
  const page = await api('GET', `/marketplace/agents/${agent.id}/reviews?limit=1&sort=highest`, null)
  assert.equal(page.status, 200)
  assert.equal(page.json.meta.total, 2)
  assert.equal(page.json.data.length, 1)
  assert.equal(page.json.data[0].rating, 3)
  assert.equal(page.json.data[0].isMine, false)

  const del = await api('DELETE', `/agents/${agent.id}/reviews/${reviewId}`, u1)
  assert.deepEqual(del.json.data.stats, { ratingAvg: 2, reviewCount: 1 })
  const stored = await dbPool.query('SELECT rating_avg::float AS avg, review_count FROM agents WHERE id = $1', [agent.id])
  assert.deepEqual(stored.rows[0], { avg: 2, review_count: 1 })

  // Favourites
  const fav = await api('POST', `/agents/${agent.id}/favorite`, u1)
  assert.equal(fav.status, 201)
  assert.deepEqual(fav.json.data, { favorited: true, created: true })
  const again = await api('POST', `/agents/${agent.id}/favorite`, u1)
  assert.equal(again.status, 200)
  assert.equal(again.json.data.created, false)
  const rows = await dbPool.query('SELECT COUNT(*)::int AS n FROM agent_favorites WHERE agent_id = $1 AND user_id = $2', [agent.id, u1.userId])
  assert.equal(rows.rows[0].n, 1)
  assert.equal((await api('GET', `/marketplace/agents/${agent.id}`, u1)).json.data.agent.isFavorite, true)
  assert.equal((await api('GET', `/marketplace/agents/${agent.id}`, u2)).json.data.agent.isFavorite, false)
  assert.equal((await api('GET', `/marketplace/agents/${agent.id}`, null)).json.data.agent.stats.favoriteCount, 1)

  const myFavs = await api('GET', '/users/me/favorites', u1)
  assert.deepEqual(myFavs.json.data.map((a: { id: string }) => a.id), [agent.id])
  assert.ok(myFavs.json.data[0].favoritedAt)
  assert.deepEqual((await api('GET', '/users/me/favorites', u2)).json.data, [])
  assert.equal((await api('GET', '/users/me/favorites', null)).status, 401)

  assert.equal((await api('POST', `/agents/${draft.id}/favorite`, owner)).json.error.code, 'AGENT_NOT_FAVORITABLE')
  assert.equal((await api('POST', `/agents/${draft.id}/favorite`, u1)).status, 404)

  // Unpublished favourites drop out of the list; removal is idempotent
  await api('POST', `/agents/${agent.id}/unpublish`, owner, {})
  assert.deepEqual((await api('GET', '/users/me/favorites', u1)).json.data, [])
  assert.deepEqual((await api('DELETE', `/agents/${agent.id}/favorite`, u1)).json.data, { favorited: false, removed: true })
  assert.deepEqual((await api('DELETE', `/agents/${agent.id}/favorite`, u1)).json.data, { favorited: false, removed: false })
})
