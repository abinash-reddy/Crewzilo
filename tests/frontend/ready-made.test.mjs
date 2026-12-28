// Ready-made agents and teams, the studio's tool list and the new agent
// settings. Everything offered to people must be something the engine can run.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test, { after, before } from 'node:test'
import { installBrowserGlobals, startVite } from './helpers.mjs'

let vite
let templates
let tools
let status
let sync
let teams
let flow
let starter

/** Tool keys the engine registers, read from its source. */
const ENGINE_TOOLS = Array.from(
  readFileSync(new URL('../../ai-engine/app/tools/registry.py', import.meta.url), 'utf8').matchAll(/^ {4}"([a-z_]+)": ToolDefinition\(/gm),
  (m) => m[1]
)
const NEEDS_KEY = ['web_search']

before(async () => {
  installBrowserGlobals()
  vite = await startVite()
  templates = await vite.ssrLoadModule('/src/features/agent-builder/data/agentTemplates.ts')
  tools = await vite.ssrLoadModule('/src/features/agent-builder/data/builderMockData.ts')
  status = await vite.ssrLoadModule('/src/features/agent-builder/data/toolStatus.ts')
  sync = await vite.ssrLoadModule('/src/features/agent-builder/api/builderSync.ts')
  teams = await vite.ssrLoadModule('/src/features/library/teamTemplates.ts')
  flow = await vite.ssrLoadModule('/src/features/workflows/teamFlow.ts')
  starter = await vite.ssrLoadModule('/src/features/library/addStarter.ts')
})

after(async () => {
  await vite?.close()
})

test('the engine registers the tools this test expects to find', () => {
  for (const key of ['calculator', 'date_time', 'text_stats', 'unit_convert', 'read_web_page', 'web_search', 'http_request']) {
    assert.ok(ENGINE_TOOLS.includes(key), `${key} is registered in the engine`)
  }
})

test('every tool the studio offers is one the engine has', () => {
  const ids = tools.DEFAULT_TOOLS.map((t) => t.id)
  assert.equal(new Set(ids).size, ids.length, 'no tool is listed twice')
  for (const t of tools.DEFAULT_TOOLS) {
    assert.ok(ENGINE_TOOLS.includes(t.id), `${t.id} exists in the engine`)
    assert.ok(t.name && t.description && t.example, `${t.id} is described`)
    assert.equal(t.enabled, false, 'a new agent starts with no tools')
  }
  // A tool saved under its old key is switched on under the real one; made-up keys are dropped.
  const on = tools.toolsWith(['web-search', 'calculator', 'code-exec']).filter((t) => t.enabled).map((t) => t.id)
  assert.deepEqual(on.sort(), ['calculator', 'web_search'])
})

test('tool status comes from what the engine reports', () => {
  const caps = { engineReachable: true, supportedTools: ['calculator', 'web_search'], toolsNeedingSetup: ['web_search'] }
  assert.equal(status.toolReadiness('calculator', caps), 'ready')
  assert.equal(status.toolReadiness('web_search', caps), 'needs-key')
  assert.equal(status.toolReadiness('date_time', caps), 'unavailable')
  assert.equal(status.toolReadiness('calculator', { ...caps, engineReachable: false }), 'unknown')
  assert.equal(status.toolReadiness('calculator', undefined), 'unknown')
  assert.equal(status.toolReadiness('web_search', { engineReachable: true, supportedTools: ['web_search'] }), 'ready', 'older servers report no setup list')
})

test('ready-made agents run as they are and fit the API limits', () => {
  const agents = templates.STARTER_AGENTS
  assert.ok(agents.length >= 12)
  assert.ok(!agents.some((a) => a.id === 'blank'))
  const names = agents.map((a) => a.draft.name)
  assert.equal(new Set(names).size, names.length, 'names are unique: a copy is recognised by its name')
  for (const a of agents) {
    const d = a.draft
    assert.ok(d.name.length >= 2 && d.name.length <= 140, a.id)
    assert.ok(d.shortDescription.length >= 1 && d.shortDescription.length <= 280, a.id)
    assert.ok(d.systemInstructions.trim().length >= 40, `${a.id} has real instructions`)
    assert.ok(d.tags.length <= 10)
    assert.equal(d.visibility, 'private', `${a.id} starts private`)
    assert.equal(d.pricingTier, 'free', `${a.id} is free`)
    assert.ok(d.starterPrompts.length >= 1 && d.starterPrompts.length <= 4, `${a.id} has starters`)
    for (const p of d.starterPrompts) assert.ok(p.trim().length >= 1 && p.length <= 160, `${a.id} starter fits`)
    assert.ok(templates.TONE_HEX[a.tone], `${a.id} has a colour`)
    const on = d.tools.filter((t) => t.enabled).map((t) => t.id)
    for (const key of on) {
      assert.ok(ENGINE_TOOLS.includes(key), `${a.id}: ${key} exists in the engine`)
      assert.ok(!NEEDS_KEY.includes(key), `${a.id}: ${key} would need a key`)
      assert.ok(d.systemInstructions.includes(key) || d.systemInstructions.toLowerCase().includes(key.replace('_', ' ')) || key === 'calculator', `${a.id} tells the agent to use ${key}`)
    }
  }
})

test('a draft carries its notes and starters to the API and back', () => {
  const draft = {
    ...templates.starterAgent('deadline').draft,
    knowledge: '  Office closes at 5 pm.  ',
    starterPrompts: ['  First  ', '', 'Second', 'Third', 'Fourth', 'Fifth'],
  }
  const input = sync.draftToAgentInput(draft, [{ id: 'cat-1', name: 'Productivity', slug: 'productivity' }])
  assert.equal(input.categoryId, 'cat-1')
  assert.equal(input.visibility, 'private')
  assert.equal(input.config.knowledge, 'Office closes at 5 pm.')
  assert.deepEqual(input.config.starterPrompts, ['First', 'Second', 'Third', 'Fourth'])
  assert.deepEqual(input.pricing.tier, 'free')

  const snapshot = sync.draftToSnapshot(draft)
  assert.equal(snapshot.modelConfig.knowledge, 'Office closes at 5 pm.')
  assert.deepEqual(snapshot.workflowSnapshot.tools.filter((t) => t.isEnabled).map((t) => t.toolKey), ['date_time'])
  assert.ok(!('knowledge' in sync.draftToSnapshot({ ...draft, knowledge: '   ' }).modelConfig), 'empty notes are not sent')

  const sent = sync.draftToTools(draft)
  assert.deepEqual(sent.map((t) => t.toolKey), tools.DEFAULT_TOOLS.map((t) => t.id))
  assert.ok(sent.every((t) => Object.keys(t.config).length === 0))

  const agent = {
    name: 'Old agent', shortDescription: 'x', fullDescription: null, category: { id: 'c', name: 'Research', slug: 'research' },
    iconName: 'search', tags: [], visibility: 'private', status: 'draft',
    pricing: { tier: 'free', priceAda: null, freeTrial: false, dailyLimit: null },
    config: { systemInstructions: 'Do it.', knowledge: 'A fact.', starterPrompts: ['Hi', 7] },
  }
  const loaded = sync.agentToDraft(agent, [
    { toolKey: 'web-search', isEnabled: true },
    { toolKey: 'calculator', isEnabled: false },
    { toolKey: 'email', isEnabled: true },
  ])
  assert.equal(loaded.knowledge, 'A fact.')
  assert.deepEqual(loaded.starterPrompts, ['Hi'])
  assert.deepEqual(loaded.tools.filter((t) => t.enabled).map((t) => t.id), ['web_search'])
})

test('ready-made teams are complete chains of ready-made agents', () => {
  assert.ok(teams.TEAM_TEMPLATES.length >= 5)
  const ids = teams.TEAM_TEMPLATES.map((t) => t.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const t of teams.TEAM_TEMPLATES) {
    assert.ok(t.steps.length >= 2, `${t.id} is a chain`)
    assert.ok(t.taskExample.trim().length > 0)
    const needed = teams.agentsNeeded(t)
    assert.ok(needed.length >= 1)
    assert.deepEqual(teams.unknownPlaceholders(t), [], `${t.id} only uses placeholders the server fills in`)
    assert.ok(t.steps[0].prompt.includes('{{input.message}}'), `${t.id} hands the task to its first step`)
    for (const step of t.steps.slice(1)) {
      assert.ok(/\{\{(previous|step_\d+)\.text\}\}/.test(step.prompt), `${t.id}: later steps read an earlier result`)
    }

    const agentIds = Object.fromEntries(needed.map((a, i) => [a.id, `00000000-0000-4000-8000-00000000000${i}`]))
    const built = teams.teamFlowFrom(t, agentIds)
    assert.deepEqual(built.steps.map((s) => s.key), t.steps.map((_, i) => `step_${i + 1}`))
    assert.deepEqual(flow.flowProblems(built, new Set(Object.values(agentIds))), [], `${t.id} has nothing left to fix`)
    const graph = flow.toGraph(built)
    assert.equal(graph.nodes.length, t.steps.length + 2)
    assert.equal(graph.edges.length, t.steps.length + 1)
    assert.ok(graph.nodes.slice(1, -1).every((n) => n.nodeType === 'agent' && n.config.agentId && n.config.prompt))
  }
  assert.throws(() => teams.teamFlowFrom(teams.TEAM_TEMPLATES[0], {}), /No agent for step 1/)
  const broken = { ...teams.TEAM_TEMPLATES[0], steps: [{ agent: 'page', prompt: '{{previous.text}} {{step_3.text}} {{input.file}}' }] }
  assert.equal(teams.unknownPlaceholders(broken).length, 3)
})

test('a ready-made agent someone already has is recognised, not created twice', () => {
  const page = templates.starterAgent('page')
  const mine = [
    { id: 'a1', name: 'Page Reader', status: 'archived', permissions: { canEdit: true } },
    { id: 'a2', name: 'Page Reader', status: 'draft', permissions: { canEdit: false } },
    { id: 'a3', name: 'Page Reader', status: 'draft', permissions: { canEdit: true } },
    { id: 'a4', name: 'Something else', status: 'draft', permissions: { canEdit: true } },
  ]
  assert.equal(starter.ownedCopy(page, mine).id, 'a3')
  assert.equal(starter.ownedCopy(page, mine.slice(0, 2)), undefined)
})

test('seeded marketplace agents only name tools the engine has', () => {
  const seed = readFileSync(new URL('../../backend/src/db/seed-agents.ts', import.meta.url), 'utf8')
  const lists = Array.from(seed.matchAll(/^ {4}tools: \[([^\]]*)\],$/gm), (m) => m[1])
  assert.ok(lists.length >= 12, 'the paid and the free agents are both there')
  for (const list of lists) {
    for (const key of list.split(',').map((k) => k.trim().replace(/'/g, '')).filter(Boolean)) {
      assert.ok(ENGINE_TOOLS.includes(key), `${key} exists in the engine`)
    }
  }
  assert.ok(seed.includes('workflow_snapshot = EXCLUDED.workflow_snapshot'), 'releases carry their tools')
  assert.ok(!/DELETE FROM/i.test(seed), 'the seeder deletes nothing')
})
