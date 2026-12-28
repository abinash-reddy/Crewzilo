/**
 * Agent advisor: suggestions come only from published agents, prices come from
 * the database, and word matching takes over (and says so) when no model can
 * answer. Also the choice between practice and real Cardano payments.
 */
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import http, { type Server } from 'node:http'
import test, { after, before } from 'node:test'
import type { CatalogAgent } from '../src/modules/advisor/advisor.repository.js'

const RUN = crypto.randomBytes(3).toString('hex')
let engineServer: Server
let server: Server
let baseUrl = ''
let token = ''
let slug = ''
let dbPool: typeof import('../src/config/database.js').dbPool
let match: typeof import('../src/modules/advisor/advisor.match.js')
let env: typeof import('../src/config/env.js').env
/** What the fake engine answers; receives the request it was sent. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let reply: (body: any) => object[] = () => []
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const calls: any[] = []

const BUSINESS = 'We run a small bakery and need help answering customers and checking invoices.'

async function api(path: string, body: unknown, auth = token) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
    body: JSON.stringify(body),
  })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: res.status, json: (await res.json()) as any }
}

const answer = (value: unknown) => () => [
  { type: 'result', status: 'completed', output: { text: typeof value === 'string' ? value : JSON.stringify(value) } },
]

before(async () => {
  engineServer = http
    .createServer((req, res) => {
      const chunks: Buffer[] = []
      req.on('data', (c) => chunks.push(c))
      req.on('end', () => {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
        calls.push(body)
        res.writeHead(200, { 'Content-Type': 'application/x-ndjson' })
        res.end(reply(body).map((e, i) => JSON.stringify({ seq: i + 1, at: new Date().toISOString(), ...e })).join('\n') + '\n')
      })
    })
    .listen(0)
  await new Promise<void>((r) => engineServer.once('listening', () => r()))
  const ea = engineServer.address()
  Object.assign(process.env, {
    AUTH_RATE_LIMIT_MAX: '500',
    RATE_LIMIT_MAX: '10000',
    ADVISOR_RATE_MAX: '1000',
    ENGINE_INTERNAL_TOKEN: `advisor-engine-token-${RUN}-0123456789abcdef`,
    AI_ENGINE_URL: ea && typeof ea === 'object' ? `http://127.0.0.1:${ea.port}` : '',
  })
  ;({ dbPool } = await import('../src/config/database.js'))
  ;({ env } = await import('../src/config/env.js'))
  match = await import('../src/modules/advisor/advisor.match.js')
  const { createApp } = await import('../src/app.js')
  server = createApp().listen(0)
  await new Promise<void>((r) => server.once('listening', () => r()))
  const addr = server.address()
  if (addr && typeof addr === 'object') baseUrl = `http://127.0.0.1:${addr.port}/api/v1`

  const email = `advisor_${RUN}@example.invalid`
  const reg = await api('/auth/register', {
    fullName: 'Advisor Test', username: `advisor_${RUN}`, email, password: 'Advisor123!', passwordConfirmation: 'Advisor123!',
  }, '')
  assert.equal(reg.status, 201, JSON.stringify(reg.json))
  const userId = reg.json.data.user.id as string
  await dbPool.query('UPDATE users SET email_verified = TRUE WHERE id = $1', [userId])
  token = (await api('/auth/login', { identifier: email, password: 'Advisor123!' }, '')).json.data.accessToken

  // One published, priced agent of our own; the high run count keeps it inside the catalogue's limit.
  slug = `invoice-helper-${RUN}`
  const agent = await dbPool.query<{ id: string }>(
    `INSERT INTO agents (owner_id, name, slug, short_description, tags, visibility, status, is_test, pricing_config, model_config_ref, execution_count)
     VALUES ($1, $2, $3, 'Checks invoices for a small shop', '{Invoices}', 'public', 'published', FALSE,
             '{"pricingModel":"pay_per_use_c402","priceAda":3}', '{"starterPrompts":["Check this invoice"]}', 1000000) RETURNING id`,
    [userId, `Invoice Helper ${RUN}`, slug]
  )
  const version = await dbPool.query<{ id: string }>(
    `INSERT INTO agent_versions (agent_id, version_number, status, system_prompt, model_config, published_by, published_at)
     VALUES ($1, '1.0.0', 'published', 'Check invoices.', '{}', $2, NOW()) RETURNING id`,
    [agent.rows[0].id, userId]
  )
  await dbPool.query('UPDATE agents SET current_published_version_id = $2 WHERE id = $1', [agent.rows[0].id, version.rows[0].id])
})

after(async () => {
  await dbPool.query("UPDATE agents SET is_test = TRUE, execution_count = 0 WHERE slug = $1", [slug])
  await new Promise<void>((r) => server.close(() => r()))
  await new Promise<void>((r) => engineServer.close(() => r()))
  await dbPool.end()
  const { closeRedis } = (await import('../src/config/redis.js')) as { closeRedis?: () => Promise<unknown> }
  await closeRedis?.()
})

test('signing in and a real description are required', async () => {
  assert.equal((await api('/advisor/suggest', { business: BUSINESS }, '')).status, 401)
  assert.equal((await api('/advisor/suggest', { business: 'shop' })).status, 400)
  assert.equal((await api('/advisor/suggest', { business: BUSINESS, extra: 1 })).status, 400)
})

test('the model picks from the catalogue; prices and names come from the database', async () => {
  reply = answer({
    summary: 'A bakery.',
    agents: [
      { slug: 'no-such-agent', reason: 'Invented', firstTask: 'x' },
      { slug, reason: 'It checks your invoices.', firstTask: 'Check: 10 loaves at 40.', priceAda: 0.01, name: 'Renamed' },
      { slug, reason: 'Twice', firstTask: 'x' },
    ],
    customAgent: { name: 'Cake Planner', job: 'Plans cakes.', instructions: 'Plan cakes.', firstTask: 'Plan.', tools: ['calculator', 'shell', 'web_search'] },
  })
  const res = await api('/advisor/suggest', { business: BUSINESS })
  assert.equal(res.status, 200)
  const { source, suggestions, customAgent, aiUnavailable } = res.json.data
  assert.equal(source, 'ai')
  assert.equal(aiUnavailable, null)
  assert.equal(suggestions.length, 1, 'unknown and repeated agents are dropped')
  assert.equal(suggestions[0].agent.name, `Invoice Helper ${RUN}`)
  assert.equal(suggestions[0].agent.priceAda, 3)
  assert.equal(suggestions[0].isExample, false)
  assert.deepEqual(customAgent.tools, ['calculator'], 'only tools that work without a key')
  const sent = calls.at(-1)
  assert.deepEqual(sent.tools, [], 'the advisor itself can use no tools')
  assert.ok(sent.input.message.includes(slug) && sent.input.message.includes(BUSINESS))
  assert.ok(!JSON.stringify(sent).includes('example.invalid'), 'nothing about the person is sent')
})

test('word matching takes over, labelled, when the model fails or answers nonsense', async () => {
  for (const [answerWith, code] of [
    [() => [{ type: 'error', code: 'PROVIDER_QUOTA_EXHAUSTED', message: 'no quota' }], 'PROVIDER_QUOTA_EXHAUSTED'],
    [answer('Sorry, I cannot do that.'), 'ANSWER_NOT_USABLE'],
    [answer({ summary: 'x', agents: [{ slug: 'nope', reason: 'r', firstTask: 't' }] }), 'ANSWER_NOT_USABLE'],
  ] as const) {
    reply = answerWith as typeof reply
    const { status, json } = await api('/advisor/suggest', { business: BUSINESS })
    assert.equal(status, 200)
    assert.equal(json.data.source, 'keywords')
    assert.equal(json.data.aiUnavailable, code)
    assert.equal(json.data.customAgent, null)
    assert.ok(json.data.suggestions.length > 0 && json.data.suggestions.every((s: { isExample: boolean }) => s.isExample))
  }
})

test('keyword reasons quote words that are really in the description', () => {
  const agent = (over: Partial<CatalogAgent>): CatalogAgent => ({
    id: over.slug ?? 'a', slug: 'a', name: 'A', shortDescription: '', category: null, tags: [], priceAda: null, tools: [], starters: ['Try me'], ...over,
  })
  const advice = match.adviceFromKeywords('I have a shop and need invoices checked', [
    agent({ slug: 'code', name: 'Coder', category: 'Coding', shortDescription: 'Fixes programs' }),
    agent({ slug: 'inv', name: 'Checker', category: 'Finance', shortDescription: 'Reads invoices' }),
  ])
  assert.deepEqual(advice.suggestions.map((s) => s.agent.slug), ['inv'])
  assert.match(advice.suggestions[0].reason, /“invoices”/)
  assert.equal(advice.suggestions[0].firstTask, 'Try me')
  assert.equal(match.parseModelAnswer('```json\n{"summary":"s","agents":[]}\n```'), null)
})

test('practice payments need both the request and permission once the server has an address', async () => {
  const saved = { address: env.PLATFORM_CARDANO_ADDRESS, allow: env.CARDANO_ALLOW_SIMULATION }
  const settle = async (simulate?: boolean) => {
    const challenge = await api('/c402/challenge', { resource: '/api/v1/executions', amountLovelace: 1_000_000 })
    assert.equal(challenge.status, 402)
    return api('/c402/settle', { nonce: challenge.json.accepts[0].nonce, txHash: crypto.randomBytes(32).toString('hex'), ...(simulate ? { simulate } : {}) })
  }
  try {
    Object.assign(env, { PLATFORM_CARDANO_ADDRESS: 'addr_test1qtestonly', CARDANO_ALLOW_SIMULATION: false })
    const refused = await settle(true)
    assert.equal(refused.status, 422)
    assert.equal(refused.json.error.code, 'SIMULATION_NOT_ALLOWED')

    Object.assign(env, { CARDANO_ALLOW_SIMULATION: true })
    const practice = await settle(true)
    assert.equal(practice.status, 200, JSON.stringify(practice.json))
    assert.equal(practice.json.data.receipt.mode, 'simulation')
    const status = await fetch(`${baseUrl}/cardano/status`, { headers: { Authorization: `Bearer ${token}` } })
    assert.equal(((await status.json()) as { data: { simulationAllowed: boolean } }).data.simulationAllowed, true)
  } finally {
    Object.assign(env, { PLATFORM_CARDANO_ADDRESS: saved.address, CARDANO_ALLOW_SIMULATION: saved.allow })
  }
})
