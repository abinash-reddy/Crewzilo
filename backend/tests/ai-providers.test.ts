/**
 * Step 7: multi-provider AI — catalog API, encrypted user credentials, model
 * routing, credential injection, per-call usage and the SSE stream.
 *
 * The AI engine is a scripted fake HTTP server (no provider is ever called).
 * Real provider smoke tests are opt-in: ai-engine/scripts/smoke_providers.py.
 */
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import http from 'node:http'
import type { Server } from 'node:http'
import test, { after, before } from 'node:test'

const RUN = crypto.randomBytes(3).toString('hex')
const TOKEN = `test-engine-token-${RUN}-0123456789abcdef`
const QUEUE = `af:test:ai:${RUN}`
const MASTER_KEY = crypto.randomBytes(32).toString('base64')
const GOOD_KEY = `sk-ant-good-${RUN}-ABCDEFGHIJKLMNOP`
const BAD_KEY = `sk-ant-bad-${RUN}-QRSTUVWXYZ012345`
const PROMPT = `You are the run-${RUN} AI provider test agent.`

// ---------------------------------------------------------------------------
// Fake engine
// ---------------------------------------------------------------------------
const received = new Map<string, any>()
const validated: { provider: string; keyLength: number }[] = []

const CATALOG = {
  providerMode: 'live',
  providers: {
    openai: { label: 'OpenAI', configured: false, keyStatus: 'not_configured', keyError: null, checkedAt: null, models: [], lastCall: null },
    anthropic: {
      label: 'Anthropic', configured: true, keyStatus: 'invalid', keyError: 'PROVIDER_AUTHENTICATION_FAILED',
      checkedAt: '2026-12-18T00:00:00Z', models: [], lastCall: null,
    },
    gemini: {
      label: 'Gemini', configured: true, keyStatus: 'valid', keyError: null, checkedAt: '2026-12-18T00:00:00Z',
      models: [
        { id: 'gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', contextWindow: 1048576, maxOutputTokens: 65536, textGeneration: true, streaming: true },
        { id: 'gemini-uncurated-x', displayName: 'Uncurated', contextWindow: null, maxOutputTokens: null, textGeneration: true, streaming: null },
      ],
      lastCall: { at: '2026-12-18T00:00:00Z', status: 'completed', errorCode: null, model: 'gemini-2.5-flash' },
    },
    nvidia: {
      label: 'NVIDIA', configured: true, keyStatus: 'valid', keyError: null, checkedAt: '2026-12-18T00:00:00Z',
      models: [{ id: 'nvidia/nemotron-3.5-lightning-30b-a3b', displayName: null, contextWindow: null, maxOutputTokens: null, textGeneration: null, streaming: null }],
      lastCall: null,
    },
  },
}

function engineHandler(req: http.IncomingMessage, res: http.ServerResponse) {
  const chunks: Buffer[] = []
  req.on('data', (c) => chunks.push(c))
  req.on('end', () => {
    if (req.headers['x-engine-token'] !== TOKEN) {
      res.writeHead(401).end()
      return
    }
    const url = req.url ?? ''
    const json = (status: number, body: unknown) =>
      res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body))
    if (req.method === 'GET' && url.startsWith('/internal/v1/catalog')) return json(200, CATALOG)
    if (req.method === 'POST' && url === '/internal/v1/credentials/validate') {
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      validated.push({ provider: body.provider, keyLength: String(body.apiKey).length })
      const good = String(body.apiKey).includes('-good-')
      return json(200, {
        provider: body.provider, valid: good, keyStatus: good ? 'valid' : 'invalid',
        errorCode: good ? null : 'PROVIDER_AUTHENTICATION_FAILED', modelCount: good ? 3 : 0,
      })
    }
    if (req.method === 'POST' && url === '/internal/v1/executions') {
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      received.set(body.executionId, body)
      res.writeHead(200, { 'Content-Type': 'application/x-ndjson' })
      let seq = 0
      const send = (e: Record<string, unknown>) => res.write(JSON.stringify({ seq: ++seq, at: new Date().toISOString(), ...e }) + '\n')
      send({ type: 'execution_started' })
      send({ type: 'step_started', step: { index: 0, name: 'Model call 1', stepType: 'llm' } })
      const fellBack = body.routing?.provider === 'anthropic' && !body.credentials?.anthropic
      const used = fellBack ? body.routing.fallback : body.routing
      const source = body.credentials?.[used.provider] ? 'user' : 'server'
      if (fellBack) {
        send({ type: 'log', level: 'WARN', event: 'provider_fallback', message: 'Anthropic failed (PROVIDER_AUTHENTICATION_FAILED); using Gemini', metadata: {} })
      }
      send({ type: 'delta', callIndex: 0, text: 'Hello ' })
      send({ type: 'delta', callIndex: 0, text: `from ${used.provider}` })
      const call = {
        index: 0, turn: 0, attempt: 0, provider: used.provider, model: used.model,
        requestedProvider: body.routing.provider, requestedModel: body.routing.model,
        fallbackReason: fellBack ? 'PROVIDER_AUTHENTICATION_FAILED' : null, credentialSource: source,
        simulated: false, status: 'completed', errorCode: null,
        // Gemini reports usage; the "anthropic" path leaves it unreported (null, not 0).
        inputTokens: used.provider === 'gemini' ? 12 : null, outputTokens: used.provider === 'gemini' ? 4 : null,
        totalTokens: used.provider === 'gemini' ? 16 : null, durationMs: 30, providerRequestId: 'req_fake_1',
        finishReason: 'stop', streamed: true,
      }
      send({ type: 'model_call', call })
      send({ type: 'model_call', call }) // duplicate delivery must be stored once
      send({ type: 'step_finished', step: { index: 0, status: 'completed', durationMs: 30, metadata: {}, error: null } })
      const fallback = fellBack
        ? { fromProvider: 'anthropic', fromModel: body.routing.model, reason: 'PROVIDER_AUTHENTICATION_FAILED', toProvider: used.provider, toModel: used.model }
        : null
      send({
        type: 'result', status: 'completed',
        output: { text: `Hello from ${used.provider}`, format: 'markdown', truncated: false },
        provider: { name: used.provider, model: used.model, simulated: false, credentialSource: source, fallback },
        unavailableTools: [], artifacts: [],
        metrics: {
          engineDurationMs: 40, stepCount: 1, toolCallCount: 0, inputTokens: call.inputTokens, outputTokens: call.outputTokens,
          modelCallCount: 1, provider: used.provider, model: used.model, fallback,
        },
      })
      res.end()
      return
    }
    json(404, { error: { code: 'NOT_FOUND' } })
  })
}

// ---------------------------------------------------------------------------
// App + modules (imported after env is set)
// ---------------------------------------------------------------------------
let engineServer: Server
let server: Server
let baseUrl = ''
let dbPool: typeof import('../src/config/database.js').dbPool
let processor: InstanceType<typeof import('../src/modules/executions/executions.processor.js').ExecutionProcessor>
let queueMod: typeof import('../src/modules/executions/executions.queue.js')
let cryptoMod: typeof import('../src/modules/ai/ai.crypto.js')
let routerMod: typeof import('../src/modules/ai/ai.modelRouter.js')
let redis: import('ioredis').Redis
const createdUserIds: string[] = []
let categoryId = ''

before(async () => {
  engineServer = http.createServer(engineHandler).listen(0)
  await new Promise<void>((r) => engineServer.once('listening', () => r()))
  const ea = engineServer.address()
  const engineUrl = ea && typeof ea === 'object' ? `http://127.0.0.1:${ea.port}` : ''

  Object.assign(process.env, {
    AUTH_RATE_LIMIT_MAX: '500',
    RATE_LIMIT_MAX: '10000',
    EXEC_SUBMIT_RATE_MAX: '1000',
    AI_PROVIDER_CALL_RATE_MAX: '1000',
    ENGINE_INTERNAL_TOKEN: TOKEN,
    AI_ENGINE_URL: engineUrl,
    EXECUTION_QUEUE_KEY: QUEUE,
    AI_CREDENTIAL_ENCRYPTION_KEY: MASTER_KEY,
    AI_FALLBACK_PROVIDER: 'gemini',
    AI_FALLBACK_MODEL: 'gemini-2.5-flash',
  })

  ;({ dbPool } = await import('../src/config/database.js'))
  const { ExecutionProcessor } = await import('../src/modules/executions/executions.processor.js')
  const { EngineClient } = await import('../src/modules/executions/engine.client.js')
  queueMod = await import('../src/modules/executions/executions.queue.js')
  cryptoMod = await import('../src/modules/ai/ai.crypto.js')
  routerMod = await import('../src/modules/ai/ai.modelRouter.js')
  const { Redis } = await import('ioredis')
  redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', { maxRetriesPerRequest: 1 })
  processor = new ExecutionProcessor({ workerId: `ai-test-${RUN}`, engine: new EngineClient(engineUrl, TOKEN), leaseMs: 5_000, cancelPollMs: 150 })

  const { createApp } = await import('../src/app.js')
  server = createApp().listen(0)
  await new Promise<void>((r) => server.once('listening', () => r()))
  const addr = server.address()
  if (addr && typeof addr === 'object') baseUrl = `http://127.0.0.1:${addr.port}/api/v1`
  const reader = await newUser('aiCat')
  categoryId = (await api('GET', '/agents/categories', reader)).json.data.categories[0].id
})

after(async () => {
  if (createdUserIds.length) {
    await dbPool.query('DELETE FROM executions WHERE user_id = ANY($1::uuid[])', [createdUserIds]).catch(() => undefined)
    await dbPool.query('DELETE FROM agents WHERE owner_id = ANY($1::uuid[])', [createdUserIds]).catch(() => undefined)
    await dbPool.query('DELETE FROM audit_logs WHERE actor_user_id = ANY($1::uuid[])', [createdUserIds]).catch(() => undefined)
    await dbPool.query('DELETE FROM security_events WHERE user_id = ANY($1::uuid[])', [createdUserIds]).catch(() => undefined)
    await dbPool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [createdUserIds]).catch(() => undefined)
  }
  const keys = await redis.keys(`${QUEUE}*`).catch(() => [] as string[])
  if (keys.length) await redis.del(...keys).catch(() => undefined)
  redis.disconnect()
  await queueMod.closeProducer()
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
  const text = await res.text()
  let json: any = null
  try {
    json = JSON.parse(text)
  } catch {
    /* SSE or empty */
  }
  return { status: res.status, json, text }
}

async function newUser(label: string): Promise<TestUser> {
  const suffix = crypto.randomBytes(4).toString('hex')
  const email = `${label}_${suffix}@example.invalid`
  const password = 'AiTest123!'
  const reg = await api('POST', '/auth/register', null, {
    fullName: `AI ${label}`, username: `${label}_${suffix}`.slice(0, 40), email, password, passwordConfirmation: password,
  })
  assert.equal(reg.status, 201, JSON.stringify(reg.json))
  const userId = reg.json.data.user.id as string
  createdUserIds.push(userId)
  await dbPool.query('UPDATE users SET email_verified = TRUE WHERE id = $1', [userId])
  const login = await api('POST', '/auth/login', null, { identifier: email, password })
  return { userId, token: login.json.data.accessToken }
}

async function makeAgent(user: TestUser, name: string, config: Record<string, unknown>, tools = false) {
  const created = await api('POST', '/agents', user, {
    name, shortDescription: `Short description for ${name}`, fullDescription: `AI test agent ${name}.`, categoryId,
    tags: ['Testing'], visibility: 'public', config: { temperature: 0.1, systemInstructions: PROMPT, ...config }, pricing: { tier: 'free' },
  })
  assert.equal(created.status, 201, JSON.stringify(created.json))
  const id = created.json.data.agent.id as string
  if (tools) {
    await api('PUT', `/agents/${id}/tools`, user, { tools: [{ toolKey: 'calculator', toolName: 'Calculator', isEnabled: true }] })
  }
  assert.equal((await api('POST', `/agents/${id}/versions`, user, {})).status, 201)
  assert.equal((await api('POST', `/agents/${id}/publish`, user, {})).status, 200)
  return id
}

interface SseEvent {
  event: string
  data: any
}

async function readSse(user: TestUser, id: string, during?: () => Promise<void>): Promise<SseEvent[]> {
  const res = await fetch(`${baseUrl}/executions/${id}/stream`, { headers: { Authorization: `Bearer ${user.token}` } })
  assert.equal(res.status, 200)
  assert.match(res.headers.get('content-type') ?? '', /text\/event-stream/)
  const reader = res.body!.getReader()
  const decoder = new TextDecoder()
  const events: SseEvent[] = []
  let buffer = ''
  const pending = during?.()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let idx: number
    while ((idx = buffer.indexOf('\n\n')) >= 0) {
      const block = buffer.slice(0, idx)
      buffer = buffer.slice(idx + 2)
      const event = /^event: (.+)$/m.exec(block)?.[1]
      const data = /^data: (.+)$/m.exec(block)?.[1]
      if (event && data) events.push({ event, data: JSON.parse(data) })
    }
  }
  await pending
  return events
}

// ---------------------------------------------------------------------------
// crypto
// ---------------------------------------------------------------------------
test('AES-256-GCM: round trip, owner/provider binding, tamper detection, no fallback key', () => {
  const secret = cryptoMod.encryptSecret('sk-secret-value-123456', 'user-a', 'openai')
  assert.notEqual(secret.ciphertext, 'sk-secret-value-123456')
  assert.equal(secret.keyVersion, 1)
  assert.equal(cryptoMod.decryptSecret(secret, 'user-a', 'openai'), 'sk-secret-value-123456')
  assert.throws(() => cryptoMod.decryptSecret(secret, 'user-b', 'openai'), /could not be decrypted/)
  assert.throws(() => cryptoMod.decryptSecret(secret, 'user-a', 'gemini'), /could not be decrypted/)
  const tampered = { ...secret, ciphertext: Buffer.from('x' + secret.ciphertext).toString('base64') }
  assert.throws(() => cryptoMod.decryptSecret(tampered, 'user-a', 'openai'))
  // Two encryptions of the same value differ (fresh IV).
  assert.notEqual(cryptoMod.encryptSecret('same', 'u', 'openai').ciphertext, cryptoMod.encryptSecret('same', 'u', 'openai').ciphertext)
  // Missing or malformed master keys disable storage: there is no built-in fallback.
  assert.equal(cryptoMod.credentialKey(''), null)
  assert.equal(cryptoMod.credentialKey('too-short'), null)
  assert.equal(cryptoMod.credentialKey(crypto.randomBytes(16).toString('base64')), null)
  assert.ok(cryptoMod.credentialKey(crypto.randomBytes(32).toString('hex')))
  assert.equal(cryptoMod.keyHint('abcdefgh1234'), '…1234')
})

// ---------------------------------------------------------------------------
// catalog
// ---------------------------------------------------------------------------
test('catalog: providers need auth and report status without secrets', async () => {
  assert.equal((await api('GET', '/ai/providers', null)).status, 401)
  const user = await newUser('aiProv')
  const res = await api('GET', '/ai/providers', user)
  assert.equal(res.status, 200)
  const byId = Object.fromEntries(res.json.data.providers.map((p: any) => [p.id, p]))
  assert.deepEqual(Object.keys(byId).sort(), ['anthropic', 'gemini', 'groq', 'nvidia', 'openai', 'openrouter'])
  assert.equal(byId.gemini.status, 'available')
  assert.equal(byId.anthropic.status, 'unavailable')
  assert.equal(byId.anthropic.server.keyStatus, 'invalid')
  assert.equal(byId.openai.status, 'unavailable')
  assert.equal(byId.nvidia.supportsTools, false)
  assert.deepEqual(res.json.data.fallback, { provider: 'gemini', model: 'gemini-2.5-flash' })
  assert.equal(res.json.data.credentialStorageEnabled, true)
  assert.doesNotMatch(res.text, /apiKey|sk-|AQ\./)

  const status = await api('GET', '/ai/providers/gemini/status', user)
  assert.equal(status.status, 200)
  assert.equal(status.json.data.provider.server.lastCall.status, 'completed')
  assert.equal((await api('GET', '/ai/providers/mistral/status', user)).status, 400)
})

test('catalog: models carry only provider-reported limits; unknown stays null; no pricing', async () => {
  const user = await newUser('aiModels')
  const res = await api('GET', '/ai/models', user)
  assert.equal(res.status, 200)
  const flash = res.json.data.models.find((m: any) => m.id === 'gemini-2.5-flash')
  assert.equal(flash.contextWindow, 1048576)
  assert.equal(flash.listedByProvider, true)
  assert.equal(flash.generationVerifiedAt, '2026-12-18')
  const pro = res.json.data.models.find((m: any) => m.id === 'gemini-2.5-pro')
  assert.equal(pro.contextWindow, null)
  assert.equal(pro.listedByProvider, false)
  const gpt = res.json.data.models.find((m: any) => m.id === 'gpt-4o')
  assert.equal(gpt.contextWindow, null)
  assert.equal(gpt.listedByProvider, null, 'unknown when the provider cannot be listed')
  assert.equal(gpt.available, false)
  assert.ok(res.json.data.models.every((m: any) => m.pricing === null))
  assert.ok(res.json.data.models.every((m: any) => m.curated === true))

  const all = await api('GET', '/ai/providers/gemini/models?scope=all', user)
  assert.equal(all.status, 200)
  const extra = all.json.data.models.find((m: any) => m.id === 'gemini-uncurated-x')
  assert.equal(extra.curated, false)
  assert.ok(all.json.data.models.every((m: any) => m.provider === 'gemini'))
})

// ---------------------------------------------------------------------------
// credentials
// ---------------------------------------------------------------------------
test('credentials: encrypted at rest, masked in responses, owner-only, audited without the key', async () => {
  const owner = await newUser('aiCredOwner')
  const other = await newUser('aiCredOther')

  const bad = await api('POST', '/ai/credentials', owner, { provider: 'anthropic', apiKey: 'has space key' })
  assert.equal(bad.status, 400)
  assert.doesNotMatch(bad.text, /has space key/)

  const created = await api('POST', '/ai/credentials', owner, { provider: 'anthropic', apiKey: GOOD_KEY, label: 'Team key' })
  assert.equal(created.status, 201, created.text)
  const cred = created.json.data.credential
  assert.equal(cred.keyHint, `…${GOOD_KEY.slice(-4)}`)
  assert.equal(cred.validationStatus, 'valid')
  assert.equal(cred.providerLabel, 'Anthropic')
  assert.ok(!created.text.includes(GOOD_KEY), 'key never returned')
  assert.ok(!('ciphertext' in cred) && !('iv' in cred) && !('authTag' in cred))
  assert.equal(validated.at(-1)?.provider, 'anthropic')

  const row = (await dbPool.query('SELECT * FROM ai_provider_credentials WHERE id = $1', [cred.id])).rows[0]
  assert.ok(!JSON.stringify(row).includes(GOOD_KEY), 'no plaintext at rest')
  assert.equal(row.key_version, 1)

  assert.equal((await api('POST', '/ai/credentials', owner, { provider: 'anthropic', apiKey: GOOD_KEY })).status, 409)

  const list = await api('GET', '/ai/credentials', owner)
  assert.equal(list.json.data.credentials.length, 1)
  assert.ok(!list.text.includes(GOOD_KEY))
  assert.equal((await api('GET', '/ai/credentials', other)).json.data.credentials.length, 0)

  // Other users cannot see, change, check or delete it (404, not 403).
  assert.equal((await api('PATCH', `/ai/credentials/${cred.id}`, other, { label: 'mine now' })).status, 404)
  assert.equal((await api('POST', `/ai/credentials/${cred.id}/validate`, other)).status, 404)
  assert.equal((await api('DELETE', `/ai/credentials/${cred.id}`, other)).status, 404)

  const revalidated = await api('POST', `/ai/credentials/${cred.id}/validate`, owner)
  assert.equal(revalidated.status, 200)
  assert.equal(revalidated.json.data.credential.validationStatus, 'valid')

  const replaced = await api('PATCH', `/ai/credentials/${cred.id}`, owner, { apiKey: BAD_KEY })
  assert.equal(replaced.status, 200)
  assert.equal(replaced.json.data.credential.validationStatus, 'invalid')
  assert.equal(replaced.json.data.credential.validationError, 'PROVIDER_AUTHENTICATION_FAILED')
  assert.equal(replaced.json.data.credential.keyHint, `…${BAD_KEY.slice(-4)}`)

  const audits = await dbPool.query(
    `SELECT action, metadata FROM audit_logs WHERE actor_user_id = $1 AND resource_type = 'ai_provider_credential' ORDER BY created_at`,
    [owner.userId]
  )
  assert.deepEqual(audits.rows.map((r) => r.action), ['ai_credential.created', 'ai_credential.replaced'])
  assert.ok(!JSON.stringify(audits.rows).includes(GOOD_KEY) && !JSON.stringify(audits.rows).includes(BAD_KEY))

  assert.equal((await api('DELETE', `/ai/credentials/${cred.id}`, owner)).status, 200)
  assert.equal((await api('DELETE', `/ai/credentials/${cred.id}`, owner)).status, 404)
})

// ---------------------------------------------------------------------------
// router
// ---------------------------------------------------------------------------
test('router: rejects unsupported or unknown models instead of switching', async () => {
  const base = { toolCount: 0, userProviders: new Set<never>(), catalog: CATALOG as any }
  const code = (fn: () => unknown) => {
    try {
      fn()
    } catch (err) {
      return (err as { code: string }).code
    }
    return 'NO_ERROR'
  }
  assert.equal(code(() => routerMod.routeModel({ ...base, modelConfig: { modelProvider: 'Local Model', modelVariant: 'Llama 3.3 70B (Local)' } })), 'MODEL_NOT_AVAILABLE')
  assert.equal(code(() => routerMod.routeModel({ ...base, modelConfig: { modelProvider: 'Gemini', modelVariant: 'Not A Model!' } })), 'MODEL_NOT_AVAILABLE')
  // Listed models are checked when the provider can be listed; never replaced by the fallback.
  assert.equal(code(() => routerMod.routeModel({ ...base, modelConfig: { modelProvider: 'Gemini', modelVariant: 'gemini-2.5-pro' } })), 'MODEL_NOT_AVAILABLE')
  assert.equal(
    code(() => routerMod.routeModel({ ...base, toolCount: 1, modelConfig: { modelProvider: 'NVIDIA', modelVariant: 'Nemotron 3.5 Lightning' } })),
    'MODEL_NOT_AVAILABLE'
  )

  const ok = routerMod.routeModel({ ...base, modelConfig: { modelProvider: 'Gemini', modelVariant: 'Gemini 2.5 Flash' } })
  assert.deepEqual([ok.provider, ok.model, ok.fallback, ok.expectFallback], ['gemini', 'gemini-2.5-flash', null, false])

  // Rejected server key + configured fallback: routed with a visible fallback.
  const fb = routerMod.routeModel({ ...base, modelConfig: { modelProvider: 'Anthropic', modelVariant: 'Claude Sonnet 5.5' } })
  assert.deepEqual([fb.provider, fb.model], ['anthropic', 'claude-sonnet-5-5'])
  assert.deepEqual(fb.fallback, { provider: 'gemini', model: 'gemini-2.5-flash' })
  assert.equal(fb.expectFallback, true)

  assert.equal(fb.secondFallback, null, 'no second backup configured')

  // A second backup follows the same rules and never repeats the primary or the first one.
  const { env } = await import('../src/config/env.js')
  const claude = { ...base, modelConfig: { modelProvider: 'Anthropic', modelVariant: 'Claude Sonnet 5.5' } }
  try {
    Object.assign(env, { AI_SECOND_FALLBACK_PROVIDER: 'gemini', AI_SECOND_FALLBACK_MODEL: 'gemini-uncurated-x' })
    const two = routerMod.routeModel(claude)
    assert.deepEqual([two.fallback?.model, two.secondFallback?.model], ['gemini-2.5-flash', 'gemini-uncurated-x'])
    Object.assign(env, { AI_SECOND_FALLBACK_MODEL: 'gemini-2.5-flash' })
    assert.equal(routerMod.routeModel(claude).secondFallback, null)

    // Groq model ids carry a slash; the backup must not be dropped because of it.
    const withGroq = structuredClone(CATALOG) as any
    withGroq.providers.groq = { ...withGroq.providers.gemini, models: [{ id: 'openai/gpt-oss-120b' }] }
    Object.assign(env, { AI_SECOND_FALLBACK_PROVIDER: 'groq', AI_SECOND_FALLBACK_MODEL: 'openai/gpt-oss-120b' })
    assert.deepEqual(routerMod.routeModel({ ...claude, catalog: withGroq, toolCount: 1 }).secondFallback, {
      provider: 'groq',
      model: 'openai/gpt-oss-120b',
    })
  } finally {
    Object.assign(env, { AI_SECOND_FALLBACK_PROVIDER: '', AI_SECOND_FALLBACK_MODEL: '' })
  }

  // A saved user key makes the provider usable.
  const user = routerMod.routeModel({ ...base, userProviders: new Set(['anthropic'] as const), modelConfig: { modelProvider: 'Anthropic', modelVariant: 'Claude Sonnet 5.5' } })
  assert.equal(user.expectFallback, false)

  // Fallback unusable too: a clear error, not a silent switch.
  const broken = structuredClone(CATALOG) as any
  broken.providers.gemini.keyStatus = 'invalid'
  assert.equal(
    code(() => routerMod.routeModel({ ...base, catalog: broken, modelConfig: { modelProvider: 'Anthropic', modelVariant: 'Claude Sonnet 5.5' } })),
    'BYOK_REQUIRED'
  )
  broken.providers.openai.keyStatus = 'not_configured'
  assert.equal(
    code(() => routerMod.routeModel({ ...base, catalog: broken, modelConfig: { modelProvider: 'OpenAI', modelVariant: 'GPT-4o' } })),
    'BYOK_REQUIRED'
  )
  // Engine unreachable: availability is checked at run time instead.
  assert.equal(routerMod.routeModel({ ...base, catalog: null, modelConfig: { modelProvider: 'OpenAI', modelVariant: 'GPT-4o' } }).provider, 'openai')
})

test('model override: only editors (or agents that allow it); unsupported provider rejected at submission', async () => {
  const owner = await newUser('aiOvOwner')
  const runner = await newUser('aiOvRunner')
  const agentId = await makeAgent(owner, `Override agent ${RUN}`, { modelProvider: 'Gemini', modelVariant: 'Gemini 2.5 Flash' })

  const forbidden = await api('POST', '/executions', runner, { agentId, input: { message: 'hi' }, model: { provider: 'gemini', model: 'gemini-2.5-flash' } })
  assert.equal(forbidden.status, 403)
  assert.equal(forbidden.json.error.code, 'MODEL_OVERRIDE_FORBIDDEN')

  const allowed = await api('POST', '/executions', owner, { agentId, input: { message: 'hi' }, model: { provider: 'nvidia', model: 'Nemotron 3.5 Lightning' } })
  assert.equal(allowed.status, 202, allowed.text)
  const row = (await dbPool.query('SELECT run_config FROM executions WHERE id = $1', [allowed.json.data.execution.id])).rows[0]
  assert.deepEqual(
    [row.run_config.routing.provider, row.run_config.routing.model, row.run_config.routing.source],
    ['nvidia', 'nvidia/nemotron-3.5-lightning-30b-a3b', 'override']
  )

  const local = await makeAgent(owner, `Local agent ${RUN}`, { modelProvider: 'Local Model', modelVariant: 'Qwen 2.5 Coder' })
  const rejected = await api('POST', '/executions', owner, { agentId: local, input: { message: 'hi' } })
  assert.equal(rejected.status, 422)
  assert.equal(rejected.json.error.code, 'MODEL_NOT_AVAILABLE')
})

// ---------------------------------------------------------------------------
// worker: routing, credential injection, per-call usage, streaming
// ---------------------------------------------------------------------------
test('worker: falls back visibly to Gemini when the Anthropic key is rejected; usage per call', async () => {
  const user = await newUser('aiFallback')
  const agentId = await makeAgent(user, `Fallback agent ${RUN}`, { modelProvider: 'Anthropic', modelVariant: 'Claude Sonnet 5.5' }, true)
  const res = await api('POST', '/executions', user, { agentId, input: { message: 'hello' } })
  assert.equal(res.status, 202, res.text)
  const id = res.json.data.execution.id
  assert.equal(await processor.process(id), true)

  const sent = received.get(id)
  assert.deepEqual(sent.routing, {
    provider: 'anthropic', model: 'claude-sonnet-5-5', fallback: { provider: 'gemini', model: 'gemini-2.5-flash' }, stream: true,
  })
  assert.equal(sent.credentials, undefined, 'no user key saved, none sent')

  const exec = (await api('GET', `/executions/${id}`, user)).json.data.execution
  assert.equal(exec.status, 'completed')
  assert.equal(exec.output.text, 'Hello from gemini')

  const calls = (await api('GET', `/executions/${id}/model-calls`, user)).json.data.modelCalls
  assert.equal(calls.length, 1, 'duplicate model_call events stored once')
  assert.deepEqual(
    [calls[0].provider, calls[0].requestedProvider, calls[0].fallbackReason, calls[0].inputTokens, calls[0].estimatedCostUsd],
    ['gemini', 'anthropic', 'PROVIDER_AUTHENTICATION_FAILED', 12, null]
  )

  const metrics = (await api('GET', `/executions/${id}/metrics`, user)).json.data.metrics
  assert.equal(metrics.modelCallCount, 1)
  assert.equal(metrics.provider.name, 'gemini')
  assert.equal(metrics.provider.requestedProvider, 'anthropic')
  assert.equal(metrics.provider.fallbackReason, 'PROVIDER_AUTHENTICATION_FAILED')
  assert.equal(metrics.tokens.total, 16)
  assert.equal(metrics.cost, null, 'no verified pricing configured')

  const logs = (await api('GET', `/executions/${id}/logs`, user)).json.data.logs
  assert.ok(logs.some((l: any) => l.event === 'provider_fallback' && l.level === 'WARN'))
})

test('worker: sends the runner\'s own key at dispatch only; never stored; unknown usage stays null', async () => {
  const user = await newUser('aiUserKey')
  const saved = await api('POST', '/ai/credentials', user, { provider: 'anthropic', apiKey: GOOD_KEY })
  assert.equal(saved.status, 201)
  const agentId = await makeAgent(user, `User key agent ${RUN}`, { modelProvider: 'Anthropic', modelVariant: 'Claude Sonnet 5.5' })
  const res = await api('POST', '/executions', user, { agentId, input: { message: 'hello' } })
  assert.equal(res.status, 202, res.text)
  const id = res.json.data.execution.id
  await processor.process(id)

  assert.equal(received.get(id).credentials.anthropic, GOOD_KEY)
  const stored = await dbPool.query(
    `SELECT e.run_config::text AS rc, e.output::text AS out,
            (SELECT string_agg(message || metadata::text, ' ') FROM execution_logs WHERE execution_id = e.id) AS logs
       FROM executions e WHERE e.id = $1`,
    [id]
  )
  assert.ok(!JSON.stringify(stored.rows[0]).includes(GOOD_KEY), 'key not in run_config, output or logs')

  const calls = (await api('GET', `/executions/${id}/model-calls`, user)).json.data.modelCalls
  assert.equal(calls[0].credentialSource, 'user')
  assert.equal(calls[0].inputTokens, null)
  assert.equal(calls[0].totalTokens, null)
  const metrics = (await api('GET', `/executions/${id}/metrics`, user)).json.data.metrics
  assert.equal(metrics.tokens.input, null)
  assert.equal(metrics.tokens.reported, false)
  assert.equal(metrics.provider.credentialSource, 'user')
})

test('SSE: replay for late joiners, live deltas, one done event, owner-only, disconnect does not cancel', async () => {
  const owner = await newUser('aiSseOwner')
  const stranger = await newUser('aiSseStranger')
  const agentId = await makeAgent(owner, `Stream agent ${RUN}`, { modelProvider: 'Gemini', modelVariant: 'Gemini 2.5 Flash' })

  // Late joiner: the run already finished.
  const first = (await api('POST', '/executions', owner, { agentId, input: { message: 'one' } })).json.data.execution.id
  await processor.process(first)
  const late = await readSse(owner, first)
  assert.equal(late[0].event, 'snapshot')
  assert.equal(late.filter((e) => e.event === 'delta').map((e) => e.data.text).join(''), 'Hello from gemini')
  assert.equal(late.filter((e) => e.event === 'model_call').length, 1)
  assert.equal(late.filter((e) => e.event === 'done').length, 1)
  assert.equal(late.at(-1)!.event, 'done')
  assert.equal(late.at(-1)!.data.execution.status, 'completed')

  // Live: connected while queued, the worker runs during the stream.
  const second = (await api('POST', '/executions', owner, { agentId, input: { message: 'two' } })).json.data.execution.id
  const live = await readSse(owner, second, async () => {
    await new Promise((r) => setTimeout(r, 200))
    await processor.process(second)
  })
  assert.equal(live.filter((e) => e.event === 'delta').map((e) => e.data.text).join(''), 'Hello from gemini', 'each delta exactly once')
  assert.equal(live.filter((e) => e.event === 'done').length, 1)
  assert.ok(live.some((e) => e.event === 'log'))

  // Visibility: 404 for others, 401 without a session.
  assert.equal((await api('GET', `/executions/${second}/stream`, stranger)).status, 404)
  assert.equal((await api('GET', `/executions/${second}/stream`, null)).status, 401)

  // Closing the stream never cancels the run.
  const third = (await api('POST', '/executions', owner, { agentId, input: { message: 'three' } })).json.data.execution.id
  const ctrl = new AbortController()
  const res = await fetch(`${baseUrl}/executions/${third}/stream`, { headers: { Authorization: `Bearer ${owner.token}` }, signal: ctrl.signal })
  assert.equal(res.status, 200)
  ctrl.abort()
  await new Promise((r) => setTimeout(r, 200))
  const row = (await dbPool.query('SELECT status, cancel_requested_at FROM executions WHERE id = $1', [third])).rows[0]
  assert.equal(row.cancel_requested_at, null)
  assert.equal(row.status, 'queued')
  await processor.process(third)
  assert.equal((await api('GET', `/executions/${third}`, owner)).json.data.execution.status, 'completed')
})
