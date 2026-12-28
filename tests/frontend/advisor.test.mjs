// The advisor's sums and drafts, the agents' pictures and the answer formatter.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test, { after, before } from 'node:test'
import { installBrowserGlobals, startVite } from './helpers.mjs'

let vite
let plan
let portraits
let md

before(async () => {
  installBrowserGlobals()
  vite = await startVite()
  plan = await vite.ssrLoadModule('/src/features/advisor/advisorPlan.ts')
  portraits = await vite.ssrLoadModule('/src/components/illustrations/agentPortraits.ts')
  md = await vite.ssrLoadModule('/src/lib/markdown.ts')
})

after(async () => {
  await vite?.close()
})

const item = (id, priceAda) => ({ agent: { id, priceAda }, reason: '', firstTask: '', isExample: false })

test('the monthly cost is price times the runs entered, and nothing else', () => {
  const list = [item('a', 1), item('b', 2.5), item('c', null)]
  assert.equal(plan.monthlyAda(list, {}), 0)
  assert.equal(plan.monthlyAda(list, { a: 10, b: 2, c: 50 }), 15)
  assert.equal(plan.monthlyAda([item('x', 0.1)], { x: 3 }), 0.3)
  assert.deepEqual(['', '-4', '7.9', 'abc', '5000'].map(plan.cleanRuns), [0, 0, 7, 0, plan.MAX_RUNS])
})

test('an agent made for a business is private, free and knows the business', () => {
  const idea = { name: 'Cake Planner', job: 'Plans cakes. '.repeat(30), instructions: 'Plan.', firstTask: 'x'.repeat(400), tools: ['calculator', 'nope'] }
  const draft = plan.draftFromIdea(idea, '  We bake.  ')
  assert.equal(draft.visibility, 'private')
  assert.equal(draft.pricingTier, 'free')
  assert.match(draft.knowledge, /We bake\.$/)
  assert.deepEqual(draft.tools.filter((t) => t.enabled).map((t) => t.id), ['calculator'])
  // The server refuses anything longer.
  assert.ok(draft.starterPrompts[0].length <= 160 && draft.shortDescription.length <= 280)
})

test('every example description can be sent as it is', () => {
  for (const ex of plan.EXAMPLE_BUSINESSES) {
    assert.ok(ex.text.length >= plan.MIN_DESCRIPTION && ex.text.length <= plan.MAX_DESCRIPTION, ex.label)
  }
})

test('every published agent has a picture that suits its name', () => {
  const seed = readFileSync(new URL('../../backend/src/db/seed-agents.ts', import.meta.url), 'utf8')
  const names = Array.from(seed.matchAll(/^ {4}name: '([^']+)'/gm), (m) => m[1])
  assert.ok(names.length >= 22)
  const generic = names.filter((name) => portraits.portraitName({ name }) === 'maker')
  assert.deepEqual(generic, ['PlanBuilder'])
  assert.equal(portraits.portraitName({ name: 'CashPlanner' }), 'invoice')
  assert.equal(portraits.portraitName({ name: 'StockKeeper' }), 'units')
  assert.equal(portraits.portraitName({ name: 'Zed', category: { name: 'Sales' } }), 'lead')
  assert.equal(portraits.portraitName({}), 'maker')
})

test('priced agents cost at least the smallest Cardano charge', () => {
  const seed = readFileSync(new URL('../../backend/src/db/seed-agents.ts', import.meta.url), 'utf8')
  const prices = Array.from(seed.matchAll(/^ {4}pricePerRunAda: ([\d.]+),/gm), (m) => Number(m[1]))
  assert.ok(prices.filter((p) => p > 0).length >= 16)
  assert.ok(prices.every((p) => p === 0 || p >= 1))
  assert.ok(!/starters: .*\(paste/i.test(seed), 'example tasks can be sent without filling anything in')
})

test('an answer is split into headings, lists, quotes, tables and code', () => {
  const blocks = md.parseBlocks(
    '### **Plan**\n\nFirst **bold** line\n\n1. One\n\n2. Two\n   more\n\n- a\n  - b\n\n> Hi\n>\n> there\n\n---\n\n| A | B |\n| :--- | ---: |\n| 1 | 2 |\n\n```js\na | b\n```'
  )
  assert.deepEqual(blocks.map((b) => b.type), ['heading', 'paragraph', 'list', 'list', 'quote', 'rule', 'table', 'code'])
  assert.equal(blocks[0].text, 'Plan')
  assert.deepEqual(blocks[2].items.map((i) => i.text), ['One', 'Two more'])
  assert.deepEqual(blocks[3].items.map((i) => i.depth), [0, 1])
  assert.deepEqual(blocks[4].lines, ['Hi', 'there'])
  assert.deepEqual(blocks[6].rows, [['1', '2']])
  assert.equal(blocks[7].text, 'a | b')
})

test('inline marks are read, sums are left alone and only web links become links', () => {
  assert.deepEqual(md.parseInline('**a** and *b* `c*d*`').map((t) => t.type), ['strong', 'text', 'em', 'text', 'code'])
  assert.deepEqual(md.parseInline('2 * 3 * 4'), [{ type: 'text', text: '2 * 3 * 4' }])
  assert.equal(md.parseInline('[x](https://example.com)')[0].href, 'https://example.com')
  assert.ok(md.parseInline('[x](javascript:alert(1))').every((t) => t.type === 'text'))
})

test('sums written as LaTeX are shown as plain sums, prices are left alone', () => {
  const text = (s) => md.parseBlocks(s)[0].text
  assert.equal(text('$17400 \\times 1.18 = 20532$ is right'), '17400 × 1.18 = 20532 is right')
  assert.equal(text('It costs $5 now and $7 later'), 'It costs $5 now and $7 later')
  assert.equal(text('```\n$a \\times b$\n```'), '$a \\times b$')
})
