import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import type { Server } from 'node:http'
import { after, before, describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { dbPool } from '../src/config/database.js'
import { isPrivateIp } from '../src/modules/workflows/workflows.executor.js'
import { validateWorkflowGraph } from '../src/modules/workflows/workflows.validator.js'

let server: Server
let baseUrl = ''

async function registerUser(prefix: string) {
  const suffix = crypto.randomBytes(4).toString('hex')
  const username = `${prefix}_${suffix}`
  const email = `${username}@example.invalid`
  const password = 'Password123!'
  const res = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: `Test ${prefix}`,
      username,
      email,
      password,
      passwordConfirmation: password,
    }),
  })
  assert.equal(res.status, 201)
  const regBody = (await res.json()) as { data: { user: { id: string } } }
  await dbPool.query('UPDATE users SET email_verified = TRUE WHERE id = $1', [regBody.data.user.id])
  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: email, password }),
  })
  assert.equal(loginRes.status, 200)
  const loginBody = (await loginRes.json()) as {
    data: { user: { id: string }; accessToken: string }
  }
  return { user: loginBody.data.user, accessToken: loginBody.data.accessToken }
}

before(async () => {
  const app = createApp()
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address()
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}/api/v1`
      }
      resolve()
    })
  })
})

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

describe('Phase 4: Workflow Engine', () => {
  it('validates acyclic DAGs and rejects cycles and multiple triggers', () => {
    assert.throws(
      () =>
        validateWorkflowGraph({
          nodes: [
            { nodeKey: 't1', nodeType: 'trigger', label: 'T1', positionX: 0, positionY: 0, config: {} },
            { nodeKey: 'a', nodeType: 'transform', label: 'A', positionX: 100, positionY: 0, config: {} },
          ],
          edges: [
            { edgeKey: 'e1', sourceNodeKey: 't1', targetNodeKey: 'a', conditionConfig: {} },
            { edgeKey: 'e2', sourceNodeKey: 'a', targetNodeKey: 't1', conditionConfig: {} },
          ],
        }),
      (err: { code?: string }) => err.code === 'WORKFLOW_CYCLE_DETECTED'
    )

    assert.throws(
      () =>
        validateWorkflowGraph({
          nodes: [
            { nodeKey: 't1', nodeType: 'trigger', label: 'T1', positionX: 0, positionY: 0, config: {} },
            { nodeKey: 't2', nodeType: 'trigger', label: 'T2', positionX: 0, positionY: 80, config: {} },
          ],
          edges: [],
        }),
      (err: { code?: string }) => err.code === 'WORKFLOW_INVALID_TRIGGER'
    )

    assert.equal(isPrivateIp('127.0.0.1'), true)
    assert.equal(isPrivateIp('169.254.169.254'), true)
    assert.equal(isPrivateIp('8.8.8.8'), false)
  })

  it('creates, publishes, runs in topological order with cost sum, idempotency, and signed webhook', async () => {
    const owner = await registerUser('wfowner')
    const outsider = await registerUser('wfoutsider')

    const createRes = await fetch(`${baseUrl}/workflows`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${owner.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Parallel Analysis Pipeline',
        graph: {
          nodes: [
            { nodeKey: 'start', nodeType: 'trigger', label: 'Start', positionX: 0, positionY: 0, config: {} },
            {
              nodeKey: 'calc',
              nodeType: 'tool',
              label: 'Calc',
              positionX: 120,
              positionY: 0,
              config: { toolKey: 'calculator', expression: '21 * 2' },
            },
            {
              nodeKey: 'agent_a',
              nodeType: 'agent',
              label: 'Agent A',
              positionX: 120,
              positionY: 120,
              config: { prompt: 'Analyze {{input.topic}}', costPaise: 150, costLovelace: 500000 },
            },
            {
              nodeKey: 'summary',
              nodeType: 'transform',
              label: 'Summary',
              positionX: 280,
              positionY: 60,
              config: { template: 'score={{calc.value}}' },
            },
          ],
          edges: [
            { edgeKey: 'e1', sourceNodeKey: 'start', targetNodeKey: 'calc', conditionConfig: {} },
            { edgeKey: 'e2', sourceNodeKey: 'start', targetNodeKey: 'agent_a', conditionConfig: {} },
            { edgeKey: 'e3', sourceNodeKey: 'calc', targetNodeKey: 'summary', conditionConfig: {} },
            { edgeKey: 'e4', sourceNodeKey: 'agent_a', targetNodeKey: 'summary', conditionConfig: {} },
          ],
        },
      }),
    })
    assert.equal(createRes.status, 201)
    const created = (await createRes.json()) as { data: { workflow: { id: string } } }
    const workflowId = created.data.workflow.id

    // Cross-user isolation
    const forbidden = await fetch(`${baseUrl}/workflows/${workflowId}`, {
      headers: { Authorization: `Bearer ${outsider.accessToken}` },
    })
    assert.equal(forbidden.status, 404)

    const pubRes = await fetch(`${baseUrl}/workflows/${workflowId}/publish`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${owner.accessToken}` },
    })
    assert.equal(pubRes.status, 200)

    // Idempotent run
    const idemKey = `wf-idem-${crypto.randomBytes(4).toString('hex')}`
    const run1 = await fetch(`${baseUrl}/workflows/${workflowId}/run`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${owner.accessToken}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idemKey,
      },
      body: JSON.stringify({ input: { topic: 'Cardano' } }),
    })
    assert.equal(run1.status, 200)
    const run1Body = (await run1.json()) as {
      data: {
        run: { id: string; status: string; total_cost_paise: string; total_cost_lovelace: string }
        steps: Array<{ node_key: string; status: string; output_summary: Record<string, unknown> }>
      }
    }
    assert.equal(run1Body.data.run.status, 'completed')
    assert.equal(run1Body.data.run.total_cost_paise, '150')
    assert.equal(run1Body.data.run.total_cost_lovelace, '500000')
    assert.equal(run1Body.data.steps.length, 4)
    const summaryStep = run1Body.data.steps.find((s) => s.node_key === 'summary')
    assert.equal(summaryStep?.output_summary.result, 'score=42')

    const run2 = await fetch(`${baseUrl}/workflows/${workflowId}/run`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${owner.accessToken}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idemKey,
      },
      body: JSON.stringify({ input: { topic: 'Cardano' } }),
    })
    assert.equal(run2.status, 200)
    const run2Body = (await run2.json()) as { data: { run: { id: string } } }
    assert.equal(run2Body.data.run.id, run1Body.data.run.id)

    // Signed webhook trigger
    const secRes = await fetch(`${baseUrl}/workflows/${workflowId}/webhook-secret`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${owner.accessToken}` },
    })
    assert.equal(secRes.status, 200)
    const { webhookSecret } = ((await secRes.json()) as { data: { webhookSecret: string } }).data
    const secretHash = crypto.createHash('sha256').update(webhookSecret).digest('hex')
    const payloadStr = JSON.stringify({ topic: 'WebhookRun' })
    const sig = crypto.createHmac('sha256', secretHash).update(payloadStr).digest('hex')

    const badWebhook = await fetch(`${baseUrl}/workflows/${workflowId}/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-AgentForge-Signature': '00'.repeat(32) },
      body: payloadStr,
    })
    assert.equal(badWebhook.status, 401)

    const okWebhook = await fetch(`${baseUrl}/workflows/${workflowId}/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-AgentForge-Signature': `sha256=${sig}` },
      body: payloadStr,
    })
    assert.equal(okWebhook.status, 200)

    // The signing key stays on the server: responses only say that one is set.
    for (const path of ['/workflows', `/workflows/${workflowId}`]) {
      const res = await fetch(`${baseUrl}${path}`, { headers: { Authorization: `Bearer ${owner.accessToken}` } })
      const text = await res.text()
      assert.equal(res.status, 200)
      assert.equal(text.includes('webhook_secret_hash'), false, `${path} must not return the signing key`)
      assert.equal(text.includes(secretHash), false)
      assert.equal(text.includes('"has_webhook_secret":true'), true)
    }
  })
})
