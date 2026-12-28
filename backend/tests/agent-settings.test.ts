/**
 * What an agent carries into a run: its tools, voice, answer format, reference
 * notes and conversation starters. Real test database and Redis; the AI engine
 * is a fake that records the request it was sent.
 */
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import http from 'node:http'
import type { Server } from 'node:http'
import os from 'node:os'
import path from 'node:path'
import test, { after, before } from 'node:test'

const RUN = crypto.randomBytes(3).toString('hex')
const TOKEN = `test-engine-token-${RUN}-0123456789abcdef`
const QUEUE = `af:test:settings:${RUN}`
const ARTIFACT_DIR = path.join(os.tmpdir(), `af-settings-${RUN}`)
const NOTES = `Opening hours ${RUN}: 9 to 5 on weekdays.`
const PROMPT = `You answer questions about the shop ${RUN}.`

let engineServer: Server
let server: Server
let baseUrl = ''
let dbPool: typeof import('../src/config/database.js').dbPool
let processor: InstanceType<typeof import('../src/modules/executions/executions.processor.js').ExecutionProcessor>
let queueMod: typeof import('../src/modules/executions/executions.queue.js')
let categoryId = ''
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const engineCalls: any[] = []

function engineHandler(req: http.IncomingMessage, res: http.ServerResponse) {
  const chunks: Buffer[] = []
  req.on('data', (c) => chunks.push(c))
  req.on('end', () => {
    if (req.method === 'GET' && req.url === '/internal/v1/capabilities') {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(
        JSON.stringify({
          executionTypes: ['agent_chat'],
          tools: ['calculator', 'date_time', 'web_search'],
          toolsNeedingSetup: ['web_search', 42],
          providerMode: 'live',
          providers: { openai: false, anthropic: true, gemini: false },
        })
      )
      return
    }
    if (req.method === 'GET') {
      res.writeHead(404, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: { code: 'NOT_FOUND' } }))
      return
    }
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    engineCalls.push(body)
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson' })
    const send = (e: object) => res.write(JSON.stringify({ at: new Date().toISOString(), ...e }) + '\n')
    send({ seq: 1, type: 'execution_started', executionId: body.executionId })
    send({ seq: 2, type: 'result', status: 'completed', output: { text: 'ok', format: 'text', truncated: false }, provider: { name: 'fake', model: 'fake', simulated: true }, unavailableTools: [], artifacts: [], metrics: { engineDurationMs: 3, stepCount: 1, toolCallCount: 0, outputSizeBytes: 2 } })
    res.end()
  })
}

interface TestUser {
  userId: string
  token: string
}

async function api(method: string, p: string, user: TestUser | null, body?: unknown) {
  const res = await fetch(`${baseUrl}${p}`, {
    method,
    headers: {
      ...(user ? { Authorization: `Bearer ${user.token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let json: any = null
  try {
    json = await res.json()
  } catch {
    /* empty body */
  }
  return { status: res.status, json }
}

async function newUser(label: string): Promise<TestUser> {
  const suffix = crypto.randomBytes(4).toString('hex')
  const email = `${label}_${suffix}@example.invalid`
  const password = 'Settings123!'
  const reg = await api('POST', '/auth/register', null, {
    fullName: `Settings ${label}`,
    username: `${label}_${suffix}`.slice(0, 40),
    email,
    password,
    passwordConfirmation: password,
  })
  assert.equal(reg.status, 201, JSON.stringify(reg.json))
  const userId = reg.json.data.user.id as string
  await dbPool.query('UPDATE users SET email_verified = TRUE WHERE id = $1', [userId])
  const login = await api('POST', '/auth/login', null, { identifier: email, password })
  assert.equal(login.status, 200)
  return { userId, token: login.json.data.accessToken }
}

const baseAgent = (name: string, config: Record<string, unknown>) => ({
  name,
  shortDescription: `Short description for ${name}`,
  fullDescription: `Agent settings test agent ${name}.`,
  categoryId,
  tags: ['Testing'],
  visibility: 'public',
  config: { modelProvider: 'Anthropic', modelVariant: 'Claude 3.5 Haiku', systemInstructions: PROMPT, ...config },
  pricing: { tier: 'free' },
})

before(async () => {
  engineServer = http.createServer(engineHandler).listen(0)
  await new Promise<void>((r) => engineServer.once('listening', () => r()))
  const ea = engineServer.address()
  const engineUrl = ea && typeof ea === 'object' ? `http://127.0.0.1:${ea.port}` : ''
  Object.assign(process.env, {
    AUTH_RATE_LIMIT_MAX: '500',
    RATE_LIMIT_MAX: '10000',
    ENGINE_INTERNAL_TOKEN: TOKEN,
    AI_ENGINE_URL: engineUrl,
    EXECUTION_QUEUE_KEY: QUEUE,
    ARTIFACT_STORAGE_DIR: ARTIFACT_DIR,
    EXEC_SUBMIT_RATE_MAX: '1000',
  })
  ;({ dbPool } = await import('../src/config/database.js'))
  const { ExecutionProcessor } = await import('../src/modules/executions/executions.processor.js')
  const { EngineClient } = await import('../src/modules/executions/engine.client.js')
  const storageMod = await import('../src/modules/executions/artifacts.storage.js')
  queueMod = await import('../src/modules/executions/executions.queue.js')
  processor = new ExecutionProcessor({
    workerId: `settings-worker-${RUN}`,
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
  categoryId = (await api('GET', '/agents/categories', await newUser('setCat'))).json.data.categories[0].id
})

after(async () => {
  const { Redis } = await import('ioredis')
  const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', { maxRetriesPerRequest: 1 })
  await redis.del(QUEUE).catch(() => undefined)
  redis.disconnect()
  ;(await import('../src/config/redis.js')).redisClient.disconnect()
  await queueMod.closeProducer()
  await new Promise<void>((r) => server.close(() => r()))
  engineServer.closeAllConnections()
  await new Promise<void>((r) => engineServer.close(() => r()))
  await dbPool.end()
})

test('reference notes and starters are validated, and only the starters are public', async () => {
  const owner = await newUser('setOwner')
  const visitor = await newUser('setVisitor')

  const tooMany = await api('POST', '/agents', owner, baseAgent(`Too many ${RUN}`, { starterPrompts: ['a', 'b', 'c', 'd', 'e'] }))
  assert.equal(tooMany.status, 400, 'at most four starters')
  const tooLong = await api('POST', '/agents', owner, baseAgent(`Too long ${RUN}`, { knowledge: 'x'.repeat(8_001) }))
  assert.equal(tooLong.status, 400, 'reference notes are capped')
  const secret = await api('POST', '/agents', owner, baseAgent(`Secret ${RUN}`, { knowledge: `key sk-${'a1B2'.repeat(10)}` }))
  assert.equal(secret.status, 400, 'credentials are refused in notes too')

  const created = await api('POST', '/agents', owner, baseAgent(`Shop helper ${RUN}`, {
    knowledge: NOTES,
    starterPrompts: ['  When are you open?  ', 'Do you deliver?'],
    personality: 'Friendly Mentor',
    responseFormat: 'Plain Text',
  }))
  assert.equal(created.status, 201, JSON.stringify(created.json))
  const agent = created.json.data.agent
  assert.deepEqual(agent.starterPrompts, ['When are you open?', 'Do you deliver?'])
  assert.equal(agent.config.knowledge, NOTES, 'the owner sees their notes')

  const version = await api('POST', `/agents/${agent.id}/versions`, owner, {})
  assert.equal(version.status, 201)
  assert.equal(version.json.data.version.snapshot.modelConfig.knowledge, NOTES, 'the release keeps the notes')
  assert.equal((await api('POST', `/agents/${agent.id}/publish`, owner, {})).status, 200)

  const detail = await api('GET', `/marketplace/agents/${agent.id}`, visitor)
  assert.equal(detail.status, 200)
  assert.deepEqual(detail.json.data.agent.starterPrompts, ['When are you open?', 'Do you deliver?'])
  const listing = await api('GET', `/marketplace/agents?search=${encodeURIComponent(`Shop helper ${RUN}`)}`, visitor)
  assert.equal(listing.status, 200)
  for (const text of [JSON.stringify(detail.json), JSON.stringify(listing.json)]) {
    assert.ok(!text.includes(NOTES), 'reference notes never reach the marketplace')
    assert.ok(!text.includes(PROMPT), 'instructions never reach the marketplace')
  }
  assert.equal((await api('GET', `/agents/${agent.id}`, visitor)).json.data.agent.config, null)
})

test('a run carries the instructions unchanged, plus voice, format, notes and only the enabled tools', async () => {
  const owner = await newUser('runOwner')
  const visitor = await newUser('runVisitor')
  const created = await api('POST', '/agents', owner, baseAgent(`Run settings ${RUN}`, {
    knowledge: NOTES,
    personality: 'Analytical Researcher',
    responseFormat: 'Markdown',
    temperature: 0.3,
  }))
  const id = created.json.data.agent.id as string
  const tools = await api('PUT', `/agents/${id}/tools`, owner, {
    tools: [
      { toolKey: 'date_time', toolName: 'Date and time', isEnabled: true },
      { toolKey: 'unit_convert', toolName: 'Unit converter', isEnabled: true },
      { toolKey: 'read_web_page', toolName: 'Web page reader', isEnabled: false },
    ],
  })
  assert.equal(tools.status, 200, JSON.stringify(tools.json))
  assert.equal((await api('POST', `/agents/${id}/versions`, owner, {})).status, 201)
  assert.equal((await api('POST', `/agents/${id}/publish`, owner, {})).status, 200)

  const started = await api('POST', '/executions', visitor, { agentId: id, input: { message: 'When are you open?' } })
  assert.equal(started.status, 202, JSON.stringify(started.json))
  assert.equal(await processor.process(started.json.data.execution.id), true)

  const call = engineCalls.find((c) => c.executionId === started.json.data.execution.id)
  assert.ok(call, 'the engine was called')
  assert.equal(call.version.systemPrompt, PROMPT, 'instructions are sent exactly as written')
  assert.deepEqual(
    { voice: call.version.modelConfig.personality, format: call.version.modelConfig.responseFormat, notes: call.version.modelConfig.knowledge, temperature: call.version.modelConfig.temperature },
    { voice: 'Analytical Researcher', format: 'Markdown', notes: NOTES, temperature: 0.3 }
  )
  assert.deepEqual(call.tools.map((t: { toolKey: string }) => t.toolKey).sort(), ['date_time', 'unit_convert'], 'a switched-off tool is not granted')

  // The visitor never sees what was sent.
  const mine = await api('GET', `/executions/${started.json.data.execution.id}`, visitor)
  assert.ok(!JSON.stringify(mine.json).includes(NOTES))
})

test('capabilities name the tools that still need a key on the server', async () => {
  const user = await newUser('capUser')
  const caps = await api('GET', '/executions/capabilities', user)
  assert.equal(caps.status, 200)
  assert.deepEqual(caps.json.data.supportedTools, ['calculator', 'date_time', 'web_search'])
  assert.deepEqual(caps.json.data.toolsNeedingSetup, ['web_search'], 'non-string entries are dropped')
})
