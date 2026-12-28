/**
 * Paying for runs: the wallet, both payment routes (credits and Cardano C402
 * receipts), settlement when a run ends, and workflows whose agent steps are
 * real runs. Real test database and Redis; the AI engine is a scripted fake.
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
const QUEUE = `af:test:paid:${RUN}`
const ARTIFACT_DIR = path.join(os.tmpdir(), `af-paid-${RUN}`)

let engineServer: Server
let server: Server
let baseUrl = ''
let dbPool: typeof import('../src/config/database.js').dbPool
let processor: InstanceType<typeof import('../src/modules/executions/executions.processor.js').ExecutionProcessor>
let queueMod: typeof import('../src/modules/executions/executions.queue.js')
let categoryId = ''
const createdUserIds: string[] = []

/** Fake engine: "fail ..." ends as failed, anything else echoes the message in capitals. */
function engineHandler(req: http.IncomingMessage, res: http.ServerResponse) {
  const chunks: Buffer[] = []
  req.on('data', (c) => chunks.push(c))
  req.on('end', () => {
    if (req.method === 'GET' && req.url === '/internal/v1/capabilities') {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(
        JSON.stringify({ executionTypes: ['agent_chat'], tools: ['calculator'], providerMode: 'live', providers: { openai: false, anthropic: true, gemini: false } })
      )
      return
    }
    if (req.method === 'GET') {
      res.writeHead(404, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: { code: 'NOT_FOUND' } }))
      return
    }
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    const message = String(body.input?.message ?? '')
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson' })
    const send = (e: object) => res.write(JSON.stringify({ at: new Date().toISOString(), ...e }) + '\n')
    send({ seq: 1, type: 'execution_started', executionId: body.executionId })
    if (message.startsWith('fail')) {
      send({ seq: 2, type: 'error', status: 'failed', error: { code: 'PROVIDER_ERROR', message: 'The provider refused', retryable: false }, metrics: { stepCount: 1, toolCallCount: 0 } })
    } else {
      const text = message.toUpperCase()
      send({ seq: 2, type: 'result', status: 'completed', output: { text, format: 'text', truncated: false }, provider: { name: 'fake', model: 'fake', simulated: true }, unavailableTools: [], artifacts: [], metrics: { engineDurationMs: 3, stepCount: 1, toolCallCount: 0, outputSizeBytes: text.length } })
    }
    res.end()
  })
}

interface TestUser {
  userId: string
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
  const password = 'PaidRun123!'
  const reg = await api('POST', '/auth/register', null, {
    fullName: `Paid ${label}`,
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
  return { userId, token: login.json.data.accessToken }
}

/** A published public agent; `priceAda` 0 makes it free. */
async function publishAgent(owner: TestUser, name: string, priceAda: number): Promise<string> {
  const created = await api('POST', '/agents', owner, {
    name,
    shortDescription: `Short description for ${name}`,
    fullDescription: `Paid run test agent ${name}.`,
    categoryId,
    tags: ['Testing'],
    visibility: 'public',
    config: { modelProvider: 'Anthropic', modelVariant: 'Claude 3.5 Haiku', systemInstructions: `You are ${name}.` },
    pricing: priceAda > 0 ? { tier: 'c402', priceAda } : { tier: 'free' },
  })
  assert.equal(created.status, 201, JSON.stringify(created.json))
  const id = created.json.data.agent.id as string
  assert.equal((await api('POST', `/agents/${id}/versions`, owner, {})).status, 201)
  assert.equal((await api('POST', `/agents/${id}/publish`, owner, {})).status, 200)
  return id
}

const balanceOf = async (u: TestUser) => (await api('GET', '/wallet/balance', u)).json.data.balance
const topUp = (u: TestUser, amountPaise: number) => api('POST', '/wallet/test-topup', u, { amountPaise })
const run = (u: TestUser, agentId: string, message: string, payment?: unknown) =>
  api('POST', '/executions', u, { agentId, input: { message }, ...(payment ? { payment } : {}) })
const statusOf = async (u: TestUser, id: string) => (await api('GET', `/executions/${id}`, u)).json.data.execution.status
const paymentOf = async (u: TestUser, id: string) => (await api('GET', `/executions/${id}/payment`, u)).json.data.payment

/** A signed C402 receipt for an agent (the test server has no platform address, so it is a simulation). */
async function receiptFor(u: TestUser, agentId: string, amountLovelace: number): Promise<string> {
  const challenge = await api('POST', '/c402/challenge', u, { resource: `agent:${agentId}`, amountLovelace })
  assert.equal(challenge.status, 402)
  const settled = await api('POST', '/c402/settle', u, {
    nonce: challenge.json.accepts[0].nonce,
    txHash: crypto.randomBytes(32).toString('hex'),
    agentId,
  })
  assert.equal(settled.status, 200, JSON.stringify(settled.json))
  assert.equal(settled.json.data.receipt.mode, 'simulation')
  return settled.json.data.receipt.receiptId as string
}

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
    RAZORPAY_KEY_ID: '',
    RAZORPAY_KEY_SECRET: '',
    PLATFORM_CARDANO_ADDRESS: '',
    PLATFORM_FEE_BPS: '2000',
    TESTNET_ADA_INR_RATE: '50',
  })
  ;({ dbPool } = await import('../src/config/database.js'))
  const { ExecutionProcessor } = await import('../src/modules/executions/executions.processor.js')
  const { EngineClient } = await import('../src/modules/executions/engine.client.js')
  const storageMod = await import('../src/modules/executions/artifacts.storage.js')
  queueMod = await import('../src/modules/executions/executions.queue.js')
  processor = new ExecutionProcessor({
    workerId: `paid-worker-${RUN}`,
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
  categoryId = (await api('GET', '/agents/categories', await newUser('paidCat'))).json.data.categories[0].id
})

after(async () => {
  // Ledger rows are append-only by design, so their users stay in the test database.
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

test('every account can read and top up its own wallet; nobody reads it signed out', async () => {
  const viewer = await newUser('walletViewer')
  assert.equal((await api('GET', '/wallet/balance', null)).status, 401)
  assert.equal((await api('POST', '/wallet/test-topup', null, { amountPaise: 1000 })).status, 401)

  assert.equal((await balanceOf(viewer)).creditsInrPaise, 0)
  const options = (await api('GET', '/wallet/topup-options', viewer)).json.data
  assert.equal(options.sandbox, true)
  assert.deepEqual(options.razorpay, { configured: false, keyId: null })

  const added = await topUp(viewer, 25_000)
  assert.equal(added.status, 201)
  assert.equal(added.json.data.balance.creditsInrPaise, 25_000)
  assert.equal((await topUp(viewer, 99)).status, 400, 'below the minimum')
  assert.equal((await topUp(viewer, 500_000)).status, 201)
  for (let i = 0; i < 9; i++) await topUp(viewer, 500_000)
  const over = await topUp(viewer, 500_000)
  assert.equal(over.status, 422)
  assert.equal(over.json.error.code, 'SANDBOX_LIMIT')

  const tx = (await api('GET', '/wallet/transactions', viewer)).json.data.transactions
  assert.ok(tx.length >= 2)
  assert.ok(tx.every((t: { description: string }) => t.description === 'Sandbox test credits (not real money)'))
})

test('credits: a paid run needs payment, is held, split on success and visible to both sides', async () => {
  const owner = await newUser('creditOwner')
  const buyer = await newUser('creditBuyer')
  const agentId = await publishAgent(owner, `Paid ${RUN}`, 2)

  const unpaid = await run(buyer, agentId, 'hello')
  assert.equal(unpaid.status, 402)
  assert.equal(unpaid.json.error.code, 'PAYMENT_REQUIRED')
  assert.deepEqual(
    { ada: unpaid.json.error.details.priceAda, lovelace: unpaid.json.error.details.priceLovelace, paise: unpaid.json.error.details.pricePaise },
    { ada: 2, lovelace: 2_000_000, paise: 10_000 }
  )

  const broke = await run(buyer, agentId, 'hello', { method: 'credits' })
  assert.equal(broke.status, 402)
  assert.equal(broke.json.error.code, 'INSUFFICIENT_BALANCE')
  assert.equal((await api('GET', '/executions', buyer)).json.data.items?.length ?? 0, 0, 'nothing was queued')

  await topUp(buyer, 15_000)
  const paid = await run(buyer, agentId, 'hello', { method: 'credits' })
  assert.equal(paid.status, 202, JSON.stringify(paid.json))
  const id = paid.json.data.execution.id as string
  assert.deepEqual(await balanceOf(buyer).then((b) => [b.creditsInrPaise, b.heldInrPaise]), [5_000, 10_000])
  assert.equal((await paymentOf(buyer, id)).status, 'held')

  assert.equal(await processor.process(id), true)
  assert.equal(await statusOf(buyer, id), 'completed')
  assert.deepEqual(await balanceOf(buyer).then((b) => [b.creditsInrPaise, b.heldInrPaise]), [5_000, 0])
  assert.equal((await balanceOf(owner)).devPayableInrPaise, 8_000, '80% to the developer')
  assert.deepEqual(await paymentOf(buyer, id), { method: 'credits', currency: 'INR', amountMinor: 10_000, status: 'paid', receiptId: null, mode: null })

  // The owner tests their own agent without paying.
  const own = await run(owner, agentId, 'hello')
  assert.equal(own.status, 202)
  assert.equal(await paymentOf(owner, own.json.data.execution.id), null)
  await processor.process(own.json.data.execution.id)

  // Someone else cannot read the buyer's payment.
  assert.equal((await api('GET', `/executions/${id}/payment`, await newUser('nosy'))).status, 404)
})

test('credits: a failed or cancelled run gives the money back', async () => {
  const owner = await newUser('refundOwner')
  const buyer = await newUser('refundBuyer')
  const agentId = await publishAgent(owner, `Refund ${RUN}`, 1)
  await topUp(buyer, 10_000)

  const failing = await run(buyer, agentId, 'fail please', { method: 'credits' })
  assert.equal(failing.status, 202)
  assert.equal((await balanceOf(buyer)).creditsInrPaise, 5_000)
  await processor.process(failing.json.data.execution.id)
  assert.equal(await statusOf(buyer, failing.json.data.execution.id), 'failed')
  assert.deepEqual(await balanceOf(buyer).then((b) => [b.creditsInrPaise, b.heldInrPaise]), [10_000, 0])
  assert.equal((await paymentOf(buyer, failing.json.data.execution.id)).status, 'refunded')
  assert.equal((await balanceOf(owner)).devPayableInrPaise, 0)

  const queued = await run(buyer, agentId, 'hello', { method: 'credits' })
  assert.equal((await balanceOf(buyer)).heldInrPaise, 5_000)
  const cancelled = await api('POST', `/executions/${queued.json.data.execution.id}/cancel`, buyer)
  assert.equal(cancelled.status, 200, JSON.stringify(cancelled.json))
  assert.deepEqual(await balanceOf(buyer).then((b) => [b.creditsInrPaise, b.heldInrPaise]), [10_000, 0])
})

test('Cardano: a receipt pays for exactly one run of its own agent', async () => {
  const owner = await newUser('adaOwner')
  const buyer = await newUser('adaBuyer')
  const stranger = await newUser('adaStranger')
  const agentId = await publishAgent(owner, `Ada ${RUN}`, 2)
  const otherAgent = await publishAgent(owner, `Ada other ${RUN}`, 2)

  const small = await receiptFor(buyer, agentId, 1_000_000)
  const tooSmall = await run(buyer, agentId, 'hello', { method: 'c402', receiptId: small })
  assert.equal(tooSmall.json.error.code, 'RECEIPT_TOO_SMALL')

  const receipt = await receiptFor(buyer, agentId, 2_000_000)
  assert.equal((await run(stranger, agentId, 'hello', { method: 'c402', receiptId: receipt })).json.error.code, 'RECEIPT_NOT_FOUND')
  assert.equal((await run(buyer, otherAgent, 'hello', { method: 'c402', receiptId: receipt })).json.error.code, 'RECEIPT_NOT_FOUND')
  assert.equal((await run(buyer, agentId, 'hello', { method: 'c402', receiptId: 'rcpt_does_not_exist' })).json.error.code, 'RECEIPT_NOT_FOUND')

  // A failed run frees the receipt, so the payment is not lost.
  const failed = await run(buyer, agentId, 'fail please', { method: 'c402', receiptId: receipt })
  assert.equal(failed.status, 202, JSON.stringify(failed.json))
  assert.equal((await run(buyer, agentId, 'again', { method: 'c402', receiptId: receipt })).json.error.code, 'RECEIPT_ALREADY_USED')
  await processor.process(failed.json.data.execution.id)

  const ok = await run(buyer, agentId, 'hello', { method: 'c402', receiptId: receipt })
  assert.equal(ok.status, 202, JSON.stringify(ok.json))
  await processor.process(ok.json.data.execution.id)
  assert.equal(await statusOf(buyer, ok.json.data.execution.id), 'completed')
  assert.deepEqual(await paymentOf(buyer, ok.json.data.execution.id), {
    method: 'c402',
    currency: 'ADA',
    amountMinor: 2_000_000,
    status: 'paid',
    receiptId: receipt,
    mode: 'simulation',
  })
  assert.equal((await run(buyer, agentId, 'once more', { method: 'c402', receiptId: receipt })).json.error.code, 'RECEIPT_ALREADY_USED')
  // A simulated payment moved no money, so it must never show up as earnings.
  assert.equal((await balanceOf(owner)).devPayableAdaLovelace, 0)

  // A receipt cannot be pinned to somebody else's run: that run "does not exist" for the payer.
  const challenge = await api('POST', '/c402/challenge', stranger, { resource: `agent:${agentId}`, amountLovelace: 2_000_000 })
  const hijack = await api('POST', '/c402/settle', stranger, {
    nonce: challenge.json.accepts[0].nonce,
    txHash: crypto.randomBytes(32).toString('hex'),
    agentId,
    executionId: ok.json.data.execution.id,
  })
  assert.equal(hijack.status, 404)
  assert.equal(hijack.json.error.code, 'EXECUTION_NOT_FOUND')
})

test('workflow: agent steps are real runs, chained, and paid only with consent', async () => {
  const owner = await newUser('flowOwner')
  const builder = await newUser('flowBuilder')
  const free = await publishAgent(owner, `Flow free ${RUN}`, 0)
  const paid = await publishAgent(owner, `Flow paid ${RUN}`, 1)

  const created = await api('POST', '/workflows', builder, {
    name: `Chain ${RUN}`,
    graph: {
      nodes: [
        { nodeKey: 'start', nodeType: 'trigger', label: 'Start', positionX: 0, positionY: 0, config: {} },
        { nodeKey: 'a', nodeType: 'agent', label: 'First', positionX: 0, positionY: 100, config: { agentId: free, prompt: 'one {{input.message}}' } },
        { nodeKey: 'b', nodeType: 'agent', label: 'Second', positionX: 0, positionY: 200, config: { agentId: paid, prompt: 'two {{previous.text}}' } },
        { nodeKey: 'end', nodeType: 'output', label: 'Result', positionX: 0, positionY: 300, config: {} },
      ],
      edges: [
        { edgeKey: 'e1', sourceNodeKey: 'start', targetNodeKey: 'a', conditionConfig: {} },
        { edgeKey: 'e2', sourceNodeKey: 'a', targetNodeKey: 'b', conditionConfig: {} },
        { edgeKey: 'e3', sourceNodeKey: 'b', targetNodeKey: 'end', conditionConfig: {} },
      ],
    },
  })
  assert.equal(created.status, 201, JSON.stringify(created.json))
  const workflowId = created.json.data.workflow.id as string

  /** Plays the worker while a workflow run waits on its agent steps. */
  const drive = async <T>(pending: Promise<T>): Promise<T> => {
    let done = false
    void pending.finally(() => (done = true))
    while (!done) {
      const queued = await dbPool.query<{ id: string }>("SELECT id FROM executions WHERE user_id = $1 AND status = 'queued'", [builder.userId])
      for (const row of queued.rows) await processor.process(row.id)
      await new Promise((r) => setTimeout(r, 40))
    }
    return pending
  }

  // Without consent the free step runs and the paid one stops the workflow.
  const refused = await drive(api('POST', `/workflows/${workflowId}/run`, builder, { input: { message: 'hi' } }))
  assert.equal(refused.status, 200, JSON.stringify(refused.json))
  assert.equal(refused.json.data.run.status, 'failed')
  assert.match(refused.json.data.run.error_message, /costs 1 ADA per run/)
  const stepA = refused.json.data.steps.find((s: { node_key: string }) => s.node_key === 'a')
  assert.equal(stepA.output_summary.text, 'ONE HI')

  // With consent but no credits the step fails cleanly and nothing is charged.
  const broke = await drive(api('POST', `/workflows/${workflowId}/run`, builder, { input: { message: 'hi' }, payWithCredits: true }))
  assert.equal(broke.json.data.run.status, 'failed')
  assert.match(broke.json.data.run.error_message, /Insufficient balance/)

  await topUp(builder, 5_000)
  const ok = await drive(api('POST', `/workflows/${workflowId}/run`, builder, { input: { message: 'hi' }, payWithCredits: true }))
  assert.equal(ok.json.data.run.status, 'completed', JSON.stringify(ok.json.data.run))
  const byKey = Object.fromEntries(ok.json.data.steps.map((s: { node_key: string }) => [s.node_key, s]))
  assert.equal(byKey.a.output_summary.text, 'ONE HI')
  assert.equal(byKey.b.output_summary.text, 'TWO ONE HI', 'the second agent received the first one\'s answer')
  assert.equal(byKey.end.output_summary.text, 'TWO ONE HI')
  assert.equal(Number(ok.json.data.run.total_cost_paise), 5_000)
  assert.equal((await balanceOf(builder)).creditsInrPaise, 0)
  assert.equal((await balanceOf(owner)).devPayableInrPaise, 4_000)

  // Background mode answers at once; the run is followed through its own URL.
  await topUp(builder, 5_000)
  const started = await api('POST', `/workflows/${workflowId}/run`, builder, { input: { message: 'yo' }, payWithCredits: true, background: true })
  assert.equal(started.json.data.run.status, 'running')
  const runId = started.json.data.run.id as string
  const finished = await drive(
    (async () => {
      for (;;) {
        const got = await api('GET', `/workflows/${workflowId}/runs/${runId}`, builder)
        if (got.json.data.run.status !== 'running') return got
        await new Promise((r) => setTimeout(r, 60))
      }
    })()
  )
  assert.equal(finished.json.data.run.status, 'completed')
  assert.equal(finished.json.data.steps.length, 4)

  // A workflow cannot run an agent its runner may not see.
  const secret = await api('POST', '/agents', owner, {
    name: `Flow private ${RUN}`,
    shortDescription: 'Private agent for the workflow test',
    categoryId,
    visibility: 'private',
    config: { modelProvider: 'Anthropic', systemInstructions: 'x' },
    pricing: { tier: 'free' },
  })
  const hidden = await api('PATCH', `/workflows/${workflowId}`, builder, {
    graph: {
      nodes: [
        { nodeKey: 'start', nodeType: 'trigger', label: 'Start', positionX: 0, positionY: 0, config: {} },
        { nodeKey: 'a', nodeType: 'agent', label: 'Hidden', positionX: 0, positionY: 100, config: { agentId: secret.json.data.agent.id } },
      ],
      edges: [{ edgeKey: 'e1', sourceNodeKey: 'start', targetNodeKey: 'a', conditionConfig: {} }],
    },
  })
  assert.equal(hidden.status, 200, JSON.stringify(hidden.json))
  const denied = await api('POST', `/workflows/${workflowId}/run`, builder, { input: { message: 'hi' } })
  assert.equal(denied.json.data.run.status, 'failed')
  assert.match(denied.json.data.run.error_message, /not found/i)
})
