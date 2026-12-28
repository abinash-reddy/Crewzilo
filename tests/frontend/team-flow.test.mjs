// Agent teams: the chain model behind the team builder, and the price quote
// the run screen reads from a 402.
import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { installBrowserGlobals, startVite } from './helpers.mjs'

let vite
let team
let executions
let requests

const A1 = '11111111-1111-4111-8111-111111111111'
const A2 = '22222222-2222-4222-8222-222222222222'

before(async () => {
  installBrowserGlobals()
  vite = await startVite()
  team = await vite.ssrLoadModule('/src/features/workflows/teamFlow.ts')
  executions = await vite.ssrLoadModule('/src/features/executions/api/executionsApi.ts')
  requests = await vite.ssrLoadModule('/src/features/auth/api/authorizedRequest.ts')
})

after(async () => {
  await vite?.close()
})

/** The graph as GET /workflows/:id returns it. */
function stored(graph) {
  return {
    nodes: graph.nodes.map((n) => ({
      node_key: n.nodeKey,
      node_type: n.nodeType,
      label: n.label,
      position_x: String(n.positionX),
      position_y: String(n.positionY),
      config: n.config,
    })),
    edges: graph.edges.map((e) => ({
      edge_key: e.edgeKey,
      source_node_key: e.sourceNodeKey,
      target_node_key: e.targetNodeKey,
      condition_config: e.conditionConfig,
    })),
  }
}

test('a team becomes one straight graph: task, steps in order, result', () => {
  const first = team.newAgentStep({ id: A1, name: 'ReviewPulse' })
  const second = { ...team.newAgentStep({ id: A2, name: 'PostCraft' }), prompt: `Write a post from: ${team.PREVIOUS_PLACEHOLDER}  ` }
  const text = team.newTemplateStep()
  const graph = team.toGraph({ steps: [first, second, text], outputTemplate: '' })

  assert.deepEqual(graph.nodes.map((n) => n.nodeType), ['trigger', 'agent', 'agent', 'transform', 'output'])
  assert.equal(graph.nodes.filter((n) => n.nodeType === 'trigger').length, 1)
  assert.deepEqual(graph.nodes[1].config, { agentId: A1, prompt: '' })
  assert.equal(graph.nodes[2].config.prompt, 'Write a post from: {{previous.text}}', 'the prompt is trimmed')
  assert.deepEqual(graph.nodes.at(-1).config, {}, 'no template: the last result is returned as it is')
  assert.equal(graph.edges.length, 4)
  graph.edges.forEach((e, i) => {
    assert.equal(e.sourceNodeKey, graph.nodes[i].nodeKey)
    assert.equal(e.targetNodeKey, graph.nodes[i + 1].nodeKey)
  })
  assert.equal(new Set(graph.edges.map((e) => e.edgeKey)).size, 4)
  // Keys must work inside {{key.text}}: no dots, only what the server's template pattern accepts.
  for (const n of graph.nodes) assert.match(n.nodeKey, /^[A-Za-z0-9_-]+$/)
})

test('a saved team reads back exactly as it was built', () => {
  const flow = {
    steps: [
      { ...team.newAgentStep({ id: A1, name: 'One' }), prompt: 'Summarise {{input.message}}' },
      { ...team.newCalculatorStep(), expression: '(2 + 3) * 4' },
      { ...team.newTemplateStep(), template: 'Total: {{previous.text}}' },
    ],
    outputTemplate: 'Done: {{previous.text}}',
  }
  const read = team.fromGraph(stored(team.toGraph(flow)))
  assert.equal(read.straight, true)
  assert.deepEqual(read.flow, flow)
})

test('branches and unknown step types are kept, and reported as not straight', () => {
  const graph = {
    nodes: [
      { node_key: 't', node_type: 'trigger', label: 'Start', position_x: 0, position_y: 0, config: {} },
      { node_key: 'a', node_type: 'http', label: 'Fetch', position_x: 0, position_y: 0, config: { url: 'https://example.invalid' } },
      { node_key: 'b', node_type: 'agent', label: 'Agent', position_x: 0, position_y: 0, config: { agentId: A1 } },
      { node_key: 'o', node_type: 'output', label: 'Out', position_x: 0, position_y: 0, config: null },
    ],
    edges: [
      { edge_key: '1', source_node_key: 't', target_node_key: 'a', condition_config: {} },
      { edge_key: '2', source_node_key: 't', target_node_key: 'b', condition_config: {} },
      { edge_key: '3', source_node_key: 'a', target_node_key: 'o', condition_config: {} },
      { edge_key: '4', source_node_key: 'b', target_node_key: 'o', condition_config: {} },
    ],
  }
  const read = team.fromGraph(graph)
  assert.equal(read.straight, false)
  assert.deepEqual(read.flow.steps.map((s) => s.kind), ['other', 'agent'])
  assert.deepEqual(read.flow.steps[0].raw, { nodeType: 'http', config: { url: 'https://example.invalid' } })
  // Saving keeps the foreign step's type and settings.
  const again = team.toGraph(read.flow)
  assert.equal(again.nodes[1].nodeType, 'http')
  assert.deepEqual(again.nodes[1].config, { url: 'https://example.invalid' })
})

test('problems name the step, and a team with none can be saved', () => {
  assert.deepEqual(team.flowProblems({ steps: [], outputTemplate: '' }), ['Add at least one step.'])
  const agent = team.newAgentStep({ id: A1, name: 'Helper' })
  const flow = { steps: [agent, { ...team.newTemplateStep(), template: ' ' }, team.newCalculatorStep()], outputTemplate: '' }
  assert.deepEqual(team.flowProblems(flow, new Set([A2])), [
    'Step 1 (Helper) uses an agent you can no longer run.',
    'Step 2 (Write text) has no text.',
    'Step 3 (Calculate) has nothing to calculate.',
  ])
  assert.deepEqual(team.flowProblems({ steps: [agent], outputTemplate: '' }, new Set([A1])), [])
  assert.deepEqual(team.flowProblems({ steps: [{ ...agent, agentId: '' }], outputTemplate: '' }), ['Step 1 (Helper) has no agent chosen.'])
})

test('the cost counts only paid agents the runner does not own, at the server rate', () => {
  const agents = new Map([
    [A1, { id: A1, pricing: { priceAda: 2 }, permissions: { canEdit: false } }],
    [A2, { id: A2, pricing: { priceAda: 5 }, permissions: { canEdit: true } }],
  ])
  const flow = {
    steps: [
      team.newAgentStep({ id: A1, name: 'Paid' }),
      team.newAgentStep({ id: A2, name: 'Mine' }),
      team.newAgentStep({ id: A1, name: 'Paid again' }),
      team.newTemplateStep(),
    ],
    outputTemplate: '',
  }
  assert.deepEqual(team.estimateCost(flow, agents, 50), { ada: 4, paidSteps: 2, paise: 20_000 })
  assert.equal(team.priceLabel(agents.get(A1)), '2 ADA per run')
  assert.equal(team.priceLabel(agents.get(A2)), 'Yours · free to run')
  assert.equal(team.priceLabel({ id: 'x', pricing: { priceAda: null }, permissions: { canEdit: false } }), 'Free')
})

test('step text and reordering', () => {
  assert.equal(team.stepText({ text: 'hello', executionId: 'x' }), 'hello')
  assert.equal(team.stepText({ result: 'made' }), 'made')
  assert.equal(team.stepText({ value: 20 }), '20')
  assert.equal(team.stepText({ message: 'the task' }), '', 'the trigger has no result of its own')
  assert.equal(team.stepText(null), '')
  const [a, b, c] = [team.newTemplateStep(), team.newTemplateStep(), team.newTemplateStep()]
  assert.deepEqual(team.moveStep([a, b, c], 0, 1), [b, a, c])
  assert.deepEqual(team.moveStep([a, b, c], 2, -1), [a, c, b])
  assert.deepEqual(team.moveStep([a, b, c], 0, -1), [a, b, c], 'the first step cannot move up')
})

test('only a 402 PAYMENT_REQUIRED with a price becomes a quote', () => {
  const quote = {
    agentId: A1, agentName: 'Paid', resource: `agent:${A1}`, priceAda: 1, priceLovelace: 1_000_000,
    pricePaise: 5000, adaInrRate: 50, isTestnetRate: true, methods: ['credits', 'c402'],
  }
  assert.deepEqual(executions.quoteFromError(new requests.ApiError('pay', 402, 'PAYMENT_REQUIRED', quote)), quote)
  assert.equal(executions.quoteFromError(new requests.ApiError('short', 402, 'INSUFFICIENT_BALANCE', { requiredMinor: 5000 })), null)
  assert.equal(executions.quoteFromError(new requests.ApiError('pay', 402, 'PAYMENT_REQUIRED', null)), null)
  assert.equal(executions.quoteFromError(new requests.ApiError('no', 403, 'PAYMENT_REQUIRED', quote)), null)
  assert.equal(executions.quoteFromError(new Error('network')), null)
  assert.match(
    executions.describeExecutionError(new requests.ApiError('x', 402, 'INSUFFICIENT_BALANCE')),
    /not have enough credits/
  )
})
