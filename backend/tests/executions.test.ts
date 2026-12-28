/**
 * Step 6: execution runtime — API, lifecycle, queue, worker processor and
 * reaper against the real test database and Redis.
 *
 * The AI engine is replaced by a scripted fake HTTP server speaking the same
 * NDJSON protocol (no LLM provider is called). The Python engine itself is
 * tested separately in ai-engine/tests.
 */
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import type { Server } from 'node:http'
import test, { after, before } from 'node:test'

const RUN = crypto.randomBytes(3).toString('hex')
const TOKEN = `test-engine-token-${RUN}-0123456789abcdef`
const QUEUE = `af:test:exec:${RUN}`
const ARTIFACT_DIR = path.join(os.tmpdir(), `af-artifacts-${RUN}`)
const LEAKED = 'sk-proj-AAAAAAAAAAAAAAAAAAAAAAAAAAAA'
const PROMPT = `You are the run-${RUN} execution test agent.`

// ---------------------------------------------------------------------------
// Fake engine
// ---------------------------------------------------------------------------
interface Received {
  headers: http.IncomingHttpHeaders
  body: any
}
const received = new Map<string, Received[]>()
const cancelCalls: string[] = []
const waitingForCancel = new Map<string, (ev: unknown) => void>()
let engineServer: Server
let engineUrl = ''

function startEvents(id: string) {
  return [
    { seq: 1, type: 'execution_started', executionId: id },
    { seq: 2, type: 'step_started', step: { index: 0, name: 'Validate configuration', stepType: 'validation' } },
    { seq: 3, type: 'step_finished', step: { index: 0, status: 'completed', durationMs: 1, metadata: {}, error: null } },
    { seq: 4, type: 'step_started', step: { index: 1, name: 'Model call 1', stepType: 'llm' } },
    { seq: 5, type: 'log', level: 'INFO', event: 'provider_request', stepIndex: 1, message: 'Calling fake provider', metadata: {} },
  ]
}

function engineHandler(req: http.IncomingMessage, res: http.ServerResponse) {
  const chunks: Buffer[] = []
  req.on('data', (c) => chunks.push(c))
  req.on('end', () => {
    if (req.headers['x-engine-token'] !== TOKEN) {
      res.writeHead(401, { 'Content-Type': 'application/json' }).end(JSON.stringify({ detail: { code: 'ENGINE_UNAUTHORIZED' } }))
      return
    }
    const url = req.url ?? ''
    if (req.method === 'GET' && url === '/internal/v1/capabilities') {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(
        JSON.stringify({ executionTypes: ['agent_chat'], tools: ['calculator'], providerMode: 'live', providers: { openai: false, anthropic: true, gemini: false } })
      )
      return
    }
    if (req.method === 'GET') {
      res.writeHead(404, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: { code: 'NOT_FOUND' } }))
      return
    }
    const cancel = url.match(/^\/internal\/v1\/executions\/([^/]+)\/cancel$/)
    if (cancel) {
      cancelCalls.push(cancel[1]!)
      const resolve = waitingForCancel.get(cancel[1]!)
      waitingForCancel.delete(cancel[1]!)
      resolve?.({ seq: 99, type: 'error', status: 'cancelled', error: { code: 'EXECUTION_CANCELLED', message: 'Execution was cancelled' }, metrics: { stepCount: 2, toolCallCount: 0 } })
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ executionId: cancel[1], signalled: Boolean(resolve) }))
      return
    }
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    const id = body.executionId as string
    received.set(id, [...(received.get(id) ?? []), { headers: req.headers, body }])
    const message = String(body.input?.message ?? '')
    const script = message.split(' ')[0]

    if (script === 'busy') {
      res.writeHead(503, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: { code: 'ENGINE_BUSY', message: 'Engine at capacity' } }))
      return
    }
    if (script === 'reject') {
      res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: { code: 'UNSUPPORTED_EXECUTION_TYPE', message: 'Unsupported' } }))
      return
    }
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson' })
    const send = (e: unknown) => res.write(JSON.stringify({ at: new Date().toISOString(), ...(e as object) }) + '\n')
    for (const e of startEvents(id)) send(e)

    if (script === 'slow') {
      waitingForCancel.set(id, (e) => {
        send({ seq: 6, type: 'step_finished', step: { index: 1, status: 'cancelled', durationMs: 5, metadata: {}, error: null } })
        send(e)
        res.end()
      })
      return
    }
    if (script === 'hang') return // never finishes; the worker deadline must fire
    if (script === 'drop') {
      res.end()
      return
    }
    if (script === 'provider') {
      send({ seq: 6, type: 'step_finished', step: { index: 1, status: 'failed', durationMs: 2, metadata: {}, error: { code: 'PROVIDER_NOT_CONFIGURED', message: 'Anthropic is not configured on this server' } } })
      send({ seq: 7, type: 'error', status: 'failed', error: { code: 'PROVIDER_NOT_CONFIGURED', message: 'Anthropic is not configured on this server', retryable: false }, metrics: { stepCount: 2, toolCallCount: 0, inputTokens: null, outputTokens: null } })
      res.end()
      return
    }
    const leak = script === 'secret'
    const text = leak ? `here is the key ${LEAKED}` : `echo: ${message}`
    send({ seq: 6, type: 'log', level: 'INFO', event: 'provider_response', stepIndex: 1, message: leak ? `token ${LEAKED}` : 'ok', metadata: { apiKey: 'abc12345', note: leak ? LEAKED : 'fine' } })
    send({ seq: 6, type: 'log', level: 'INFO', event: 'provider_response', stepIndex: 1, message: 'duplicate seq must be stored once', metadata: {} })
    send({ seq: 7, type: 'step_finished', step: { index: 1, status: 'completed', durationMs: 3, metadata: { model: 'fake' }, error: null } })
    send({ seq: 8, type: 'step_started', step: { index: 2, name: 'Prepare result', stepType: 'output' } })
    send({ seq: 9, type: 'step_finished', step: { index: 2, status: 'completed', durationMs: 1, metadata: {}, error: null } })
    send({
      seq: 10,
      type: 'result',
      status: 'completed',
      output: { text, format: 'markdown', truncated: false },
      provider: { name: 'fake', model: 'fake-model', simulated: true },
      unavailableTools: [],
      artifacts: [
        { filename: '../../etc/response.md', mimeType: 'text/markdown', content: text },
        { filename: 'run.sh', mimeType: 'application/x-sh', content: 'rm -rf /' },
      ],
      metrics: { engineDurationMs: 12, stepCount: 3, toolCallCount: 0, outputSizeBytes: text.length, inputTokens: null, outputTokens: null },
    })
    res.end()
  })
}

// ---------------------------------------------------------------------------
// App + modules (imported after env is set)
// ---------------------------------------------------------------------------
let server: Server
let baseUrl = ''
let dbPool: typeof import('../src/config/database.js').dbPool
let repo: typeof import('../src/modules/executions/executions.repository.js').executionsRepository
let Processor: typeof import('../src/modules/executions/executions.processor.js').ExecutionProcessor
let reapOnce: typeof import('../src/modules/executions/executions.processor.js').reapOnce
let EngineClient: typeof import('../src/modules/executions/engine.client.js').EngineClient
let storageMod: typeof import('../src/modules/executions/artifacts.storage.js')
let queueMod: typeof import('../src/modules/executions/executions.queue.js')
let processor: InstanceType<typeof Processor>
let redis: import('ioredis').Redis

const createdUserIds: string[] = []
const createdTeamIds: string[] = []
let categoryId = ''

before(async () => {
  engineServer = http.createServer(engineHandler).listen(0)
  await new Promise<void>((r) => engineServer.once('listening', () => r()))
  const ea = engineServer.address()
  if (ea && typeof ea === 'object') engineUrl = `http://127.0.0.1:${ea.port}`

  Object.assign(process.env, {
    AUTH_RATE_LIMIT_MAX: '500',
    RATE_LIMIT_MAX: '10000',
    ENGINE_INTERNAL_TOKEN: TOKEN,
    AI_ENGINE_URL: engineUrl,
    EXECUTION_QUEUE_KEY: QUEUE,
    ARTIFACT_STORAGE_DIR: ARTIFACT_DIR,
    EXEC_MAX_CONCURRENT_PER_USER: '2',
    EXEC_MAX_CONCURRENT_PER_TEAM: '3',
    EXEC_MAX_INPUT_CHARS: '500',
    EXEC_MAX_TIMEOUT_MS: '30000',
    EXEC_DEFAULT_TIMEOUT_MS: '10000',
    EXECUTION_REQUEUE_AFTER_MS: '1000',
    EXEC_SUBMIT_RATE_MAX: '1000',
  })

  ;({ dbPool } = await import('../src/config/database.js'))
  ;({ executionsRepository: repo } = await import('../src/modules/executions/executions.repository.js'))
  ;({ ExecutionProcessor: Processor, reapOnce } = await import('../src/modules/executions/executions.processor.js'))
  ;({ EngineClient } = await import('../src/modules/executions/engine.client.js'))
  storageMod = await import('../src/modules/executions/artifacts.storage.js')
  queueMod = await import('../src/modules/executions/executions.queue.js')
  const { Redis } = await import('ioredis')
  redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', { maxRetriesPerRequest: 1 })

  processor = new Processor({
    workerId: `test-worker-${RUN}`,
    engine: new EngineClient(engineUrl, TOKEN),
    storage: new storageMod.LocalArtifactStorage(ARTIFACT_DIR),
    cancelPollMs: 150,
    graceMs: 600,
    leaseMs: 5_000,
  })

  const { createApp } = await import('../src/app.js')
  server = createApp().listen(0)
  await new Promise<void>((r) => server.once('listening', () => r()))
  const addr = server.address()
  if (addr && typeof addr === 'object') baseUrl = `http://127.0.0.1:${addr.port}/api/v1`
  const reader = await newUser('execCat')
  categoryId = (await api('GET', '/agents/categories', reader)).json.data.categories[0].id
})

after(async () => {
  if (createdUserIds.length) {
    await dbPool.query('DELETE FROM executions WHERE user_id = ANY($1::uuid[])', [createdUserIds]).catch(() => undefined)
    await dbPool.query(
      'DELETE FROM executions WHERE agent_id IN (SELECT id FROM agents WHERE owner_id = ANY($1::uuid[]))',
      [createdUserIds]
    ).catch(() => undefined)
    await dbPool.query('DELETE FROM agents WHERE owner_id = ANY($1::uuid[])', [createdUserIds]).catch(() => undefined)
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
  await redis.del(QUEUE).catch(() => undefined)
  redis.disconnect()
  // The /health check (queue health test) opens the shared health-check client.
  ;(await import('../src/config/redis.js')).redisClient.disconnect()
  await queueMod.closeProducer()
  await fs.rm(ARTIFACT_DIR, { recursive: true, force: true })
  await new Promise<void>((r) => server.close(() => r()))
  engineServer.closeAllConnections()
  await new Promise<void>((r) => engineServer.close(() => r()))
  await dbPool.end()
})

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
interface TestUser {
  userId: string
  email: string
  token: string
}

async function api(method: string, p: string, user: TestUser | null, body?: unknown, headers: Record<string, string> = {}) {
  const res = await fetch(`${baseUrl}${p}`, {
    method,
    headers: {
      ...(user ? { Authorization: `Bearer ${user.token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  const text = await res.text()
  let json: any = null
  try {
    json = JSON.parse(text)
  } catch {
    /* non-JSON (downloads) */
  }
  return { status: res.status, json, text, headers: res.headers }
}

async function newUser(label: string): Promise<TestUser> {
  const suffix = crypto.randomBytes(4).toString('hex')
  const email = `${label}_${suffix}@example.invalid`
  const password = 'ExecTest123!'
  const reg = await api('POST', '/auth/register', null, {
    fullName: `Exec ${label}`,
    username: `${label}_${suffix}`.slice(0, 40),
    email,
    password,
    passwordConfirmation: password,
  })
  assert.equal(reg.status, 201, JSON.stringify(reg.json))
  const userId = reg.json.data.user.id as string
  createdUserIds.push(userId)
  await dbPool.query('UPDATE users SET email_verified = TRUE WHERE id = $1', [userId])
  const login = await api('POST', '/auth/login', null, { identifier: email, password })
  assert.equal(login.status, 200)
  return { userId, email, token: login.json.data.accessToken }
}

function agentBody(name: string, extra: Record<string, unknown> = {}) {
  return {
    name,
    shortDescription: `Short description for ${name}`,
    fullDescription: `Execution test agent ${name}.`,
    categoryId,
    tags: ['Testing'],
    visibility: 'public',
    config: { modelProvider: 'Anthropic', modelVariant: 'Claude 3.5 Haiku', temperature: 0.1, maxTokens: 900000, systemInstructions: PROMPT },
    pricing: { tier: 'free' },
    ...extra,
  }
}

/** Agent with tools (calculator on, web-search off) and one version; published unless told otherwise. */
async function makeAgent(user: TestUser, name: string, { publish = true, extra = {} as Record<string, unknown> } = {}) {
  const created = await api('POST', '/agents', user, agentBody(name, extra))
  assert.equal(created.status, 201, JSON.stringify(created.json))
  const agent = created.json.data.agent
  const tools = await api('PUT', `/agents/${agent.id}/tools`, user, {
    tools: [
      { toolKey: 'calculator', toolName: 'Calculator', isEnabled: true },
      { toolKey: 'web-search', toolName: 'Web search', isEnabled: false },
    ],
  })
  assert.equal(tools.status, 200, JSON.stringify(tools.json))
  const version = await api('POST', `/agents/${agent.id}/versions`, user, {})
  assert.equal(version.status, 201, JSON.stringify(version.json))
  if (publish) {
    const pub = await api('POST', `/agents/${agent.id}/publish`, user, {})
    assert.equal(pub.status, 200, JSON.stringify(pub.json))
  }
  return { id: agent.id as string, versionId: version.json.data.version.id as string }
}

async function start(user: TestUser, body: Record<string, unknown>, headers: Record<string, string> = {}) {
  return api('POST', '/executions', user, body, headers)
}

async function startOk(user: TestUser, agentId: string, message: string, extra: Record<string, unknown> = {}) {
  const res = await start(user, { agentId, input: { message }, ...extra })
  assert.equal(res.status, 202, JSON.stringify(res.json))
  return res.json.data.execution as { id: string; status: string; mode: string }
}

const getExec = async (user: TestUser, id: string) => (await api('GET', `/executions/${id}`, user)).json.data.execution

async function waitFor(fn: () => Promise<boolean>, ms = 5_000) {
  const until = Date.now() + ms
  while (Date.now() < until) {
    if (await fn()) return
    await new Promise((r) => setTimeout(r, 50))
  }
  throw new Error('condition not met in time')
}

// ---------------------------------------------------------------------------
// Authentication, validation, limits
// ---------------------------------------------------------------------------
test('Executions require authentication on every endpoint', async () => {
  const id = crypto.randomUUID()
  for (const [m, p] of [
    ['POST', '/executions'],
    ['GET', '/executions'],
    ['GET', `/executions/${id}`],
    ['POST', `/executions/${id}/cancel`],
    ['GET', `/executions/${id}/logs`],
    ['GET', `/executions/${id}/steps`],
    ['GET', `/executions/${id}/metrics`],
    ['GET', `/executions/${id}/artifacts`],
    ['GET', '/executions/capabilities'],
  ] as const) {
    assert.equal((await api(m, p, null, m === 'POST' ? {} : undefined)).status, 401, `${m} ${p}`)
  }
})

test('Creation input is validated and limits can only be lowered', async () => {
  const u = await newUser('valid')
  const { id } = await makeAgent(u, `Valid ${RUN}`)
  const cases: [Record<string, unknown>, number, string][] = [
    [{ agentId: id }, 400, 'VALIDATION_ERROR'],
    [{ agentId: id, input: { message: '   ' } }, 400, 'VALIDATION_ERROR'],
    [{ agentId: id, input: { message: 'hi' }, unexpected: 1 }, 400, 'VALIDATION_ERROR'],
    [{ agentId: 'not-a-uuid', input: { message: 'hi' } }, 400, 'VALIDATION_ERROR'],
    [{ agentId: id, input: { message: 'hi' }, config: { memoryMb: 4096 } }, 400, 'VALIDATION_ERROR'],
    [{ agentId: id, input: { message: 'hi' }, config: { timeoutMs: 999_999 } }, 422, 'LIMIT_EXCEEDS_MAXIMUM'],
    [{ agentId: id, input: { message: 'hi' }, config: { maxSteps: 41 } }, 422, 'LIMIT_EXCEEDS_MAXIMUM'],
    [{ agentId: id, input: { message: 'x'.repeat(501) } }, 413, 'INPUT_TOO_LARGE'],
    [{ agentId: id, input: { message: 'hi', context: { blob: 'y'.repeat(11_000) } } }, 400, 'VALIDATION_ERROR'],
  ]
  for (const [body, status, code] of cases) {
    const res = await start(u, body)
    assert.equal(res.status, status, `${JSON.stringify(body).slice(0, 80)} -> ${JSON.stringify(res.json)}`)
    assert.equal(res.json.error?.code ?? res.json.code, code)
  }
  const badKey = await start(u, { agentId: id, input: { message: 'hi' } }, { 'Idempotency-Key': 'short' })
  assert.equal(badKey.status, 400)
  const lowered = await startOk(u, id, 'hi', { config: { timeoutMs: 5_000, maxSteps: 5 } })
  const row = await repo.findById(lowered.id)
  assert.deepEqual(row!.limits, { timeoutMs: 5_000, maxSteps: 5, maxToolCalls: 20, maxOutputChars: 50_000 })
})

// ---------------------------------------------------------------------------
// Version resolution and agent authorization
// ---------------------------------------------------------------------------
test('Version resolution: published version, draft test mode, archived and hidden agents', async () => {
  const owner = await newUser('verOwner')
  const other = await newUser('verOther')

  const pub = await makeAgent(owner, `Published ${RUN}`)
  const asOther = await startOk(other, pub.id, 'hello')
  assert.equal(asOther.mode, 'release')
  const otherRow = await repo.findById(asOther.id)
  assert.equal(otherRow!.agent_version_id, pub.versionId)
  assert.equal(otherRow!.workspace_id, null, 'marketplace runs stay in the runner\'s personal history')

  // A newer draft is only runnable by an editor, in test mode.
  const draft = await api('POST', `/agents/${pub.id}/versions`, owner, {})
  assert.equal(draft.status, 201)
  const draftId = draft.json.data.version.id
  assert.equal((await start(other, { agentId: pub.id, versionId: draftId, input: { message: 'x' } })).json.error.code, 'VERSION_NOT_FOUND')
  const ownerDraft = await startOk(owner, pub.id, 'draft run', { versionId: draftId })
  assert.equal(ownerDraft.mode, 'test')

  // Versions of another agent cannot be smuggled in.
  const foreign = await makeAgent(other, `Foreign ${RUN}`)
  assert.equal((await start(owner, { agentId: pub.id, versionId: foreign.versionId, input: { message: 'x' } })).status, 404)

  // Unpublished private agent: invisible to others, test mode for its owner.
  const priv = await makeAgent(owner, `Private ${RUN}`, { publish: false, extra: { visibility: 'private' } })
  const hidden = await start(other, { agentId: priv.id, input: { message: 'x' } })
  assert.equal(hidden.status, 404)
  assert.equal(hidden.json.error.code, 'AGENT_NOT_FOUND')
  assert.equal((await startOk(owner, priv.id, 'test')).mode, 'test')

  // No version at all.
  const bare = await api('POST', '/agents', owner, agentBody(`Bare ${RUN}`, { visibility: 'private' }))
  assert.equal((await start(owner, { agentId: bare.json.data.agent.id, input: { message: 'x' } })).json.error.code, 'NO_EXECUTABLE_VERSION')

  // Archived agents are never executable.
  const arch = await makeAgent(other, `Archived ${RUN}`)
  assert.equal((await api('POST', `/agents/${arch.id}/archive`, other, {})).status, 200)
  const archived = await start(other, { agentId: arch.id, input: { message: 'x' } })
  assert.equal(archived.status, 409)
  assert.equal(archived.json.error.code, 'AGENT_ARCHIVED')
})

test('Engine payload carries the frozen version config and enabled tools only; API never returns it', async () => {
  const u = await newUser('payload')
  const { id, versionId } = await makeAgent(u, `Payload ${RUN}`)
  const created = await startOk(u, id, 'hello payload')
  assert.equal(JSON.stringify(created).includes(PROMPT), false, 'system prompt must not be echoed')
  assert.equal(await processor.process(created.id), true)
  const [call] = received.get(created.id)!
  assert.equal(call!.headers['x-engine-token'], TOKEN)
  assert.deepEqual(Object.keys(call!.body).sort(), ['agent', 'executionId', 'executionType', 'input', 'limits', 'routing', 'tools', 'version'])
  // Step 7: routing resolved by the backend's ModelRouter; no user key saved, so no credentials field.
  assert.deepEqual(call!.body.routing, { provider: 'anthropic', model: 'claude-haiku-5-5', fallback: null, stream: true })
  assert.equal(call!.body.executionType, 'agent_chat')
  assert.equal(call!.body.version.id, versionId)
  assert.equal(call!.body.version.systemPrompt, PROMPT)
  assert.equal(call!.body.version.modelConfig.maxTokens, 32_000, 'clamped to the engine ceiling')
  assert.deepEqual(call!.body.tools, [{ toolKey: 'calculator' }], 'disabled tools are not granted')
  const detail = await api('GET', `/executions/${created.id}`, u)
  assert.equal(detail.text.includes(PROMPT), false)
  assert.equal(detail.text.includes('run_config'), false)
})

// ---------------------------------------------------------------------------
// Team / workspace authorization and history privacy
// ---------------------------------------------------------------------------
test('Workspace rules: Viewer cannot run, history is private to the runner and team admins', async () => {
  const owner = await newUser('tOwner')
  const dev = await newUser('tDev')
  const viewer = await newUser('tViewer')
  const collab = await newUser('tCollab')
  const outsider = await newUser('tOut')

  const team = await api('POST', '/teams', owner, { name: `Exec ${RUN}` })
  assert.equal(team.status, 201)
  const teamId = team.json.data.team.id
  createdTeamIds.push(teamId)
  for (const [user, role] of [[dev, 'Developer'], [viewer, 'Viewer'], [collab, 'Collaborator']] as const) {
    const inv = await api('POST', `/teams/${teamId}/invitations`, owner, { email: user.email, role })
    assert.equal(inv.status, 201, JSON.stringify(inv.json))
    const token = new URLSearchParams(String(inv.json.data.devMailPreview.previewPath).split('?')[1]).get('token')
    assert.equal((await api('POST', `/invitations/${inv.json.data.invitation.id}/accept`, user, { token })).status, 200)
  }
  const ws = await api('POST', '/workspaces', owner, { teamId, name: `WS ${RUN}` })
  assert.equal(ws.status, 201)
  const workspaceId = ws.json.data.workspace.id
  for (const [user, role] of [[dev, 'Developer'], [viewer, 'Viewer'], [collab, 'Collaborator']] as const) {
    assert.equal((await api('POST', `/workspaces/${workspaceId}/members`, owner, { userId: user.userId, role })).status, 201)
  }

  const agent = await makeAgent(owner, `Team ${RUN}`, { extra: { workspaceId, visibility: 'team' } })

  const denied = await start(viewer, { agentId: agent.id, input: { message: 'x' } })
  assert.equal(denied.status, 403)
  assert.equal(denied.json.error.code, 'EXECUTION_FORBIDDEN')
  assert.equal((await start(outsider, { agentId: agent.id, input: { message: 'x' } })).status, 404)

  const run = await startOk(dev, agent.id, 'team run')
  assert.equal((await repo.findById(run.id))!.workspace_id, workspaceId)

  assert.equal((await api('GET', `/executions/${run.id}`, owner)).status, 200, 'team Owner sees member runs')
  for (const u of [collab, viewer, outsider]) {
    assert.equal((await api('GET', `/executions/${run.id}`, u)).status, 404)
    assert.equal((await api('GET', `/executions/${run.id}/logs`, u)).status, 404)
    assert.equal((await api('POST', `/executions/${run.id}/cancel`, u)).status, 404)
  }

  const adminList = await api('GET', `/executions?workspaceId=${workspaceId}`, owner)
  assert.equal(adminList.json.meta.scope, 'workspace')
  assert.ok(adminList.json.data.some((e: { id: string }) => e.id === run.id))
  const collabList = await api('GET', `/executions?workspaceId=${workspaceId}`, collab)
  assert.equal(collabList.json.meta.scope, 'own')
  assert.equal(collabList.json.data.length, 0)

  // Team concurrency quota (limit 3): dev has 1 active; owner adds 2 more -> 3; next is refused.
  await startOk(owner, agent.id, 'team 2')
  await startOk(owner, agent.id, 'team 3')
  const over = await start(collab, { agentId: agent.id, input: { message: 'team 4' } })
  assert.equal(over.status, 429)
  assert.equal(over.json.error.code, 'EXECUTION_QUOTA_EXCEEDED')
  assert.equal(over.json.error.details.scope, 'team')
})

// ---------------------------------------------------------------------------
// Idempotency, queue submission, quotas
// ---------------------------------------------------------------------------
test('Idempotency keys return the original execution and reject different requests', async () => {
  const u = await newUser('idem')
  const { id } = await makeAgent(u, `Idem ${RUN}`)
  const key = `idem-${RUN}-0001`
  const results = await Promise.all(
    [1, 2, 3].map(() => start(u, { agentId: id, input: { message: 'same' } }, { 'Idempotency-Key': key }))
  )
  const ids = new Set(results.map((r) => r.json.data.execution.id))
  assert.equal(ids.size, 1, 'concurrent duplicates create one execution')
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 200, 202])
  const replay = await start(u, { agentId: id, input: { message: 'same' }, idempotencyKey: key })
  assert.equal(replay.status, 200)
  assert.equal(replay.json.data.idempotentReplay, true)
  const reused = await start(u, { agentId: id, input: { message: 'different' } }, { 'Idempotency-Key': key })
  assert.equal(reused.status, 409)
  assert.equal(reused.json.error.code, 'IDEMPOTENCY_KEY_REUSED')
  const count = await dbPool.query('SELECT COUNT(*)::int AS n FROM executions WHERE user_id = $1', [u.userId])
  assert.equal(count.rows[0].n, 1)
})

test('Submission enqueues the id in Redis and per-user concurrency is enforced', async () => {
  const u = await newUser('quota')
  const { id } = await makeAgent(u, `Quota ${RUN}`)
  const a = await startOk(u, id, 'one')
  const b = await startOk(u, id, 'two')
  const queued = await redis.lrange(QUEUE, 0, -1)
  assert.ok(queued.includes(a.id) && queued.includes(b.id))
  const third = await start(u, { agentId: id, input: { message: 'three' } })
  assert.equal(third.status, 429)
  assert.equal(third.json.error.code, 'EXECUTION_QUOTA_EXCEEDED')
  assert.equal(third.json.error.details.scope, 'user')
  assert.equal((await api('POST', `/executions/${a.id}/cancel`, u)).status, 200)
  await startOk(u, id, 'three again')
})

// ---------------------------------------------------------------------------
// Worker processing
// ---------------------------------------------------------------------------
test('Full run: steps, ordered de-duplicated logs, metrics, artifacts and duplicate delivery', async () => {
  const u = await newUser('run')
  const other = await newUser('runOther')
  const { id: agentId } = await makeAgent(u, `Run ${RUN}`)
  const before = (await dbPool.query('SELECT execution_count FROM agents WHERE id = $1', [agentId])).rows[0].execution_count
  const created = await startOk(u, agentId, 'hello world')
  assert.equal(created.status, 'queued')

  assert.equal(await processor.process(created.id), true)
  assert.equal(await processor.process(created.id), false, 'duplicate delivery claims nothing')

  const exec = await getExec(u, created.id)
  assert.equal(exec.status, 'completed')
  assert.equal(exec.output.text, 'echo: hello world')
  assert.equal(exec.attempts, 1)
  assert.ok(exec.startedAt && exec.completedAt)
  assert.equal(exec.error, null)

  const steps = (await api('GET', `/executions/${created.id}/steps`, u)).json.data.steps
  assert.deepEqual(steps.map((s: any) => [s.index, s.type, s.status]), [[0, 'validation', 'completed'], [1, 'llm', 'completed'], [2, 'output', 'completed']])

  const logs = (await api('GET', `/executions/${created.id}/logs`, u)).json.data
  const seqs = logs.logs.map((l: any) => l.seq)
  assert.deepEqual(seqs, [...seqs].sort((x: number, y: number) => x - y))
  assert.equal(new Set(seqs).size, seqs.length, 'replayed seq stored once')
  assert.ok(logs.logs.find((l: any) => l.event === 'provider_response').metadata.apiKey === '[REDACTED]')
  const paged = (await api('GET', `/executions/${created.id}/logs?limit=2`, u)).json.data
  assert.equal(paged.logs.length, 2)
  assert.equal(paged.hasMore, true)
  const next = (await api('GET', `/executions/${created.id}/logs?afterSeq=${paged.nextAfterSeq}&limit=100`, u)).json.data
  assert.equal(next.logs[0].seq > paged.nextAfterSeq, true)

  const metrics = (await api('GET', `/executions/${created.id}/metrics`, u)).json.data.metrics
  assert.equal(metrics.stepCount, 3)
  assert.equal(metrics.toolCallCount, 0)
  assert.equal(metrics.tokens.input, null, 'unreported tokens stay null')
  assert.equal(metrics.tokens.reported, false)
  assert.equal(metrics.cost, null)
  assert.equal(metrics.provider.simulated, true)
  assert.equal(typeof metrics.queueWaitMs, 'number')
  assert.equal(metrics.inputSizeBytes > 0, true)

  const artifacts = (await api('GET', `/executions/${created.id}/artifacts`, u)).json.data.artifacts
  assert.equal(artifacts.length, 1, 'executable artifact types are rejected')
  assert.equal(artifacts[0].filename, 'response.md', 'path components are stripped')
  assert.equal(JSON.stringify(artifacts).includes(ARTIFACT_DIR), false, 'no internal paths')
  const dl = await api('GET', `/executions/${created.id}/artifacts/${artifacts[0].id}/download`, u)
  assert.equal(dl.status, 200)
  assert.equal(dl.text, 'echo: hello world')
  assert.match(dl.headers.get('content-disposition') ?? '', /^attachment;/)
  assert.equal(dl.headers.get('x-content-type-options'), 'nosniff')
  assert.equal((await api('GET', `/executions/${created.id}/artifacts/${artifacts[0].id}/download`, other)).status, 404)
  assert.equal((await api('GET', `/executions/${created.id}/artifacts`, other)).status, 404)

  const afterCount = (await dbPool.query('SELECT execution_count FROM agents WHERE id = $1', [agentId])).rows[0].execution_count
  assert.equal(Number(afterCount), Number(before) + 1, 'counted exactly once')

  // Terminal states never go back.
  assert.equal(await repo.markRunning(created.id, `test-worker-${RUN}`, 5_000), false)
  assert.equal(await repo.run((c) => repo.finish(c, created.id, null, { status: 'failed' })), false)
  assert.equal((await api('POST', `/executions/${created.id}/cancel`, u)).json.error.code, 'EXECUTION_ALREADY_FINISHED')
})

test('Secrets emitted by the engine are redacted in output, logs, metadata and artifacts', async () => {
  const u = await newUser('secret')
  const { id } = await makeAgent(u, `Secret ${RUN}`)
  const created = await startOk(u, id, 'secret please')
  await processor.process(created.id)
  const all = [
    (await api('GET', `/executions/${created.id}`, u)).text,
    (await api('GET', `/executions/${created.id}/logs`, u)).text,
    (await api('GET', `/executions/${created.id}/steps`, u)).text,
  ].join('\n')
  assert.equal(all.includes(LEAKED), false)
  assert.ok(all.includes('[REDACTED]'))
  const raw = await dbPool.query(
    `SELECT (SELECT string_agg(message || metadata::text, ' ') FROM execution_logs WHERE execution_id = $1) AS logs,
            (SELECT output::text FROM executions WHERE id = $1) AS output`,
    [created.id]
  )
  assert.equal(JSON.stringify(raw.rows[0]).includes(LEAKED), false, 'never persisted')
  const art = (await api('GET', `/executions/${created.id}/artifacts`, u)).json.data.artifacts[0]
  const dl = await api('GET', `/executions/${created.id}/artifacts/${art.id}/download`, u)
  assert.equal(dl.text.includes(LEAKED), false)
})

test('Engine-reported failures are terminal with diagnostics (provider not configured)', async () => {
  const u = await newUser('prov')
  const { id } = await makeAgent(u, `Prov ${RUN}`)
  const created = await startOk(u, id, 'provider')
  await processor.process(created.id)
  const exec = await getExec(u, created.id)
  assert.equal(exec.status, 'failed')
  assert.equal(exec.error.code, 'PROVIDER_NOT_CONFIGURED')
  assert.match(exec.error.message, /not configured/)
  const steps = (await api('GET', `/executions/${created.id}/steps`, u)).json.data.steps
  assert.match(steps[1].error, /PROVIDER_NOT_CONFIGURED/)
  assert.equal((await api('GET', `/executions/${created.id}/artifacts`, u)).json.data.artifacts.length, 0)

  const rejected = await startOk(u, id, 'reject')
  await processor.process(rejected.id)
  const rj = await getExec(u, rejected.id)
  assert.equal(rj.status, 'failed')
  assert.equal(rj.error.code, 'UNSUPPORTED_EXECUTION_TYPE')
  assert.equal(rj.attempts, 1, 'a 4xx rejection is not retried')

  // Whoever started the runs is told about each failure, with a link to it.
  const notes = await dbPool.query<{ title: string; entity_id: string }>(
    `SELECT title, entity_id FROM notifications WHERE user_id = $1 AND entity_type = 'execution'`, [u.userId])
  assert.deepEqual(notes.rows.map((n) => n.entity_id).sort(), [created.id, rejected.id].sort())
  assert.match(notes.rows[0].title, /could not finish a run/)
})

test('Bounded retries before the engine starts; gives up after max attempts', async () => {
  const u = await newUser('retry')
  const { id } = await makeAgent(u, `Retry ${RUN}`)
  const created = await startOk(u, id, 'busy')
  for (let attempt = 1; attempt <= 3; attempt++) {
    assert.equal(await processor.process(created.id), true)
    const row = await repo.findById(created.id)
    assert.equal(row!.attempts, attempt)
    if (attempt < 3) {
      assert.equal(row!.status, 'queued')
      assert.equal(row!.error_code, 'ENGINE_BUSY')
      assert.ok(new Date(row!.available_at) > new Date(), 'backoff delays the retry')
      assert.equal(await processor.process(created.id), false, 'not claimable before it is due')
      await dbPool.query(`UPDATE executions SET available_at = NOW() - INTERVAL '1 second' WHERE id = $1`, [created.id])
    }
  }
  const exec = await getExec(u, created.id)
  assert.equal(exec.status, 'failed')
  assert.equal(exec.error.code, 'ENGINE_BUSY')
  assert.equal(received.get(created.id)!.length, 3)

  // Unreachable engine is retried too.
  const offline = new Processor({ workerId: 'offline', engine: new EngineClient('http://127.0.0.1:1', TOKEN), leaseMs: 5_000 })
  const down = await startOk(u, id, 'hello')
  await offline.process(down.id)
  const row = await repo.findById(down.id)
  assert.equal(row!.status, 'queued')
  assert.equal(row!.error_code, 'ENGINE_UNAVAILABLE')
})

test('Cancelling a queued execution prevents it from ever starting', async () => {
  const u = await newUser('cancelQ')
  const { id } = await makeAgent(u, `CancelQ ${RUN}`)
  const created = await startOk(u, id, 'hello')
  const res = await api('POST', `/executions/${created.id}/cancel`, u)
  assert.equal(res.status, 200)
  assert.equal(res.json.data.execution.status, 'cancelled')
  assert.equal(await processor.process(created.id), false)
  assert.equal(received.has(created.id), false, 'engine never called')
  const again = await api('POST', `/executions/${created.id}/cancel`, u)
  assert.equal(again.status, 409)
})

test('Cancelling a running execution signals the engine and ends as cancelled', async () => {
  const u = await newUser('cancelR')
  const { id } = await makeAgent(u, `CancelR ${RUN}`)
  const created = await startOk(u, id, 'slow')
  const running = processor.process(created.id)
  await waitFor(async () => (await repo.findById(created.id))!.status === 'running')
  const res = await api('POST', `/executions/${created.id}/cancel`, u)
  assert.equal(res.status, 202)
  assert.equal(res.json.data.execution.cancelRequested, true)
  await running
  const exec = await getExec(u, created.id)
  assert.equal(exec.status, 'cancelled')
  assert.equal(exec.error.code, 'EXECUTION_CANCELLED')
  assert.ok(cancelCalls.includes(created.id), 'engine cancel endpoint called')
  const steps = (await api('GET', `/executions/${created.id}/steps`, u)).json.data.steps
  assert.equal(steps[1].status, 'cancelled')
})

test('An unresponsive engine run times out and keeps its diagnostics', async () => {
  const u = await newUser('timeout')
  const { id } = await makeAgent(u, `Timeout ${RUN}`)
  const created = await startOk(u, id, 'hang', { config: { timeoutMs: 1_000 } })
  await processor.process(created.id)
  const exec = await getExec(u, created.id)
  assert.equal(exec.status, 'timed_out')
  assert.equal(exec.error.code, 'EXECUTION_TIMEOUT')
  const logs = (await api('GET', `/executions/${created.id}/logs`, u)).json.data.logs
  assert.ok(logs.some((l: any) => l.event === 'provider_request'), 'logs up to the timeout are kept')
  const steps = (await api('GET', `/executions/${created.id}/steps`, u)).json.data.steps
  assert.equal(steps[1].status, 'timed_out', 'open step closed with the outcome')
})

test('A stream that ends without a result fails without retry', async () => {
  const u = await newUser('drop')
  const { id } = await makeAgent(u, `Drop ${RUN}`)
  const created = await startOk(u, id, 'drop')
  await processor.process(created.id)
  const exec = await getExec(u, created.id)
  assert.equal(exec.status, 'failed')
  assert.equal(exec.error.code, 'ENGINE_STREAM_ENDED')
  assert.equal(exec.attempts, 1)
})

test('Reaper recovers lost queue messages and executions of crashed workers', async () => {
  const u = await newUser('reaper')
  const { id } = await makeAgent(u, `Reaper ${RUN}`)

  // 1. Lost message: a queued row older than the requeue window is re-enqueued.
  const lost = await startOk(u, id, 'hello')
  await redis.lrem(QUEUE, 0, lost.id)
  await dbPool.query(`UPDATE executions SET updated_at = NOW() - INTERVAL '1 minute' WHERE id = $1`, [lost.id])
  await reapOnce()
  assert.ok((await redis.lrange(QUEUE, 0, -1)).includes(lost.id))

  // 2. Worker died after claiming (pending, engine never confirmed): back to queued.
  const claimed = await repo.claim(lost.id, 'dead-worker', 5_000)
  assert.ok(claimed)
  await dbPool.query(`UPDATE executions SET lease_expires_at = NOW() - INTERVAL '1 second' WHERE id = $1`, [lost.id])
  await reapOnce()
  let row = await repo.findById(lost.id)
  assert.equal(row!.status, 'queued')
  assert.equal(row!.error_code, 'WORKER_LOST')

  // 3. Worker died while running: failed WORKER_LOST, never left running.
  await repo.claim(lost.id, 'dead-worker', 5_000)
  await repo.markRunning(lost.id, 'dead-worker', 5_000)
  await dbPool.query(`UPDATE executions SET lease_expires_at = NOW() - INTERVAL '1 second' WHERE id = $1`, [lost.id])
  await reapOnce()
  row = await repo.findById(lost.id)
  assert.equal(row!.status, 'failed')
  assert.equal(row!.error_code, 'WORKER_LOST')

  // 4. A crashed run with a pending cancel request ends as cancelled.
  const other = await startOk(u, id, 'hello')
  await repo.claim(other.id, 'dead-worker', 5_000)
  await repo.markRunning(other.id, 'dead-worker', 5_000)
  await dbPool.query(
    `UPDATE executions SET lease_expires_at = NOW() - INTERVAL '1 second', cancel_requested_at = NOW() WHERE id = $1`,
    [other.id]
  )
  await reapOnce()
  assert.equal((await repo.findById(other.id))!.status, 'cancelled')
})

test('Artifact storage refuses path traversal and expired artifacts are cleaned up', async () => {
  const storage = new storageMod.LocalArtifactStorage(ARTIFACT_DIR)
  for (const ref of ['../secret.txt', '..\\x.md', '/etc/passwd', 'a/b.txt', `${crypto.randomUUID()}.exe`]) {
    await assert.rejects(storage.get(ref), storageMod.InvalidArtifactRef)
  }
  assert.equal(storageMod.safeFilename('../../evil name.sh', 'text/plain'), 'evil-name.txt')

  const u = await newUser('retain')
  const { id } = await makeAgent(u, `Retain ${RUN}`)
  const created = await startOk(u, id, 'hello')
  await processor.process(created.id)
  const [art] = (await api('GET', `/executions/${created.id}/artifacts`, u)).json.data.artifacts
  await dbPool.query(`UPDATE execution_artifacts SET retention_expires_at = NOW() - INTERVAL '1 second' WHERE id = $1`, [art.id])
  assert.equal((await api('GET', `/executions/${created.id}/artifacts/${art.id}/download`, u)).status, 410)
  await reapOnce(storage)
  assert.equal((await api('GET', `/executions/${created.id}/artifacts`, u)).json.data.artifacts.length, 0)
})

test('History lists only visible runs with filters, pagination and a real summary', async () => {
  const u = await newUser('hist')
  const stranger = await newUser('histStranger')
  const { id } = await makeAgent(u, `Hist ${RUN}`)
  const a = await startOk(u, id, 'hello')
  await processor.process(a.id)
  const b = await startOk(u, id, 'provider')
  await processor.process(b.id)

  const all = await api('GET', '/executions?limit=1', u)
  assert.equal(all.status, 200)
  assert.equal(all.json.meta.total, 2)
  assert.equal(all.json.meta.totalPages, 2)
  assert.equal(all.json.data.length, 1)
  const failed = await api('GET', '/executions?status=failed', u)
  assert.deepEqual(failed.json.data.map((e: { id: string }) => e.id), [b.id])
  assert.equal((await api('GET', '/executions?status=bogus', u)).status, 400)
  assert.equal((await api('GET', '/executions', stranger)).json.meta.total, 0)

  const summary = (await api('GET', '/executions/summary', u)).json.data
  assert.equal(summary.total, 2)
  assert.equal(summary.byStatus.completed, 1)
  assert.equal(summary.byStatus.failed, 1)
  assert.equal(JSON.stringify(summary).includes('revenue'), false)

  const caps = (await api('GET', '/executions/capabilities', u)).json.data
  assert.equal(caps.executionEnabled, true)
  assert.equal(caps.engineReachable, true)
  assert.deepEqual(caps.providers, { openai: false, anthropic: true, gemini: false })
  assert.equal(JSON.stringify(caps).includes(TOKEN), false)
})

// ---------------------------------------------------------------------------
// Submission rate limit and queue health
// ---------------------------------------------------------------------------
test('Submissions are rate limited per user, independently of other users', async () => {
  const u = await newUser('rate')
  const other = await newUser('rateOther')
  const { id } = await makeAgent(u, `Rate ${RUN}`)
  const previous = process.env.EXEC_SUBMIT_RATE_MAX
  process.env.EXEC_SUBMIT_RATE_MAX = '1'
  try {
    const first = await startOk(u, id, 'first')
    const second = await start(u, { agentId: id, input: { message: 'second' } })
    assert.equal(second.status, 429)
    assert.equal(second.json.error.code, 'EXECUTION_RATE_LIMITED')
    // A different user has their own budget.
    const { id: otherAgent } = await makeAgent(other, `RateOther ${RUN}`)
    await startOk(other, otherAgent, 'mine')
    assert.equal((await api('POST', `/executions/${first.id}/cancel`, u)).status, 200)
  } finally {
    process.env.EXEC_SUBMIT_RATE_MAX = previous
  }
})

test('Queue health reports a stalled queue and the public health check shows status only', async () => {
  const { getQueueHealth } = await import('../src/modules/executions/executions.health.js')
  const u = await newUser('qhealth')
  const { id } = await makeAgent(u, `QHealth ${RUN}`)
  const run = await startOk(u, id, 'waiting')
  // Simulate a run that has been due for an hour with no worker consuming.
  await dbPool.query(`UPDATE executions SET available_at = NOW() - INTERVAL '1 hour' WHERE id = $1`, [run.id])
  try {
    const health = await getQueueHealth()
    assert.ok(health.dueQueued >= 1)
    assert.ok((health.oldestDueQueuedSeconds ?? 0) >= 3_500)
    assert.equal(typeof health.redisDepth, 'number')
    if (health.liveLeases === 0) {
      assert.equal(health.status, 'degraded')
      assert.match(String(health.reason), /worker/i)
    }

    const pub = await api('GET', '/health', null)
    assert.equal(pub.status, 200)
    const q = pub.json.data.dependencies.executionQueue
    assert.deepEqual(Object.keys(q).sort(), ['reason', 'status'])
    assert.equal(q.status, health.status)
    assert.equal(JSON.stringify(pub.json).includes(run.id), false)
  } finally {
    await api('POST', `/executions/${run.id}/cancel`, u)
  }
})
