/**
 * An agent team is a workflow shown as a straight chain: the task goes in, each
 * step hands its result to the next, and the last result comes out. This file
 * is the whole model: the steps, how they map to the server's workflow graph
 * and back, and what a run will cost. No React, no requests.
 */
import type { ApiWorkflowEdge, ApiWorkflowNode, WorkflowGraphPayload } from '@/features/workflows/api/workflowsApi'

export type StepKind = 'agent' | 'template' | 'calculator' | 'other'

export interface TeamStep {
  key: string
  kind: StepKind
  label: string
  /** agent: which agent runs this step. */
  agentId: string
  /** agent: what to tell it. Empty = pass on what the step before produced. */
  prompt: string
  /** template: text with {{placeholders}}. */
  template: string
  /** calculator: an arithmetic expression, placeholders allowed. */
  expression: string
  /** other: a step type this builder does not edit, kept exactly as stored. */
  raw: { nodeType: WorkflowGraphPayload['nodes'][number]['nodeType']; config: Record<string, unknown> } | null
}

export interface TeamFlow {
  steps: TeamStep[]
  /** How the final result is written. Empty = the last step's result as it is. */
  outputTemplate: string
}

export const START_KEY = 'start'
export const FINISH_KEY = 'finish'

/** Placeholders the server fills in (workflows.executor.ts). */
export const TASK_PLACEHOLDER = '{{input.message}}'
export const PREVIOUS_PLACEHOLDER = '{{previous.text}}'
export const stepPlaceholder = (key: string) => `{{${key}.text}}`

export const EMPTY_FLOW: TeamFlow = { steps: [], outputTemplate: '' }

function randomKey(): string {
  const bytes = new Uint8Array(4)
  globalThis.crypto.getRandomValues(bytes)
  return `step_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`
}

function blank(kind: StepKind, label: string): TeamStep {
  return { key: randomKey(), kind, label, agentId: '', prompt: '', template: '', expression: '', raw: null }
}

export const newAgentStep = (agent: { id: string; name: string }): TeamStep => ({
  ...blank('agent', agent.name),
  agentId: agent.id,
})
export const newTemplateStep = (): TeamStep => ({ ...blank('template', 'Write text'), template: PREVIOUS_PLACEHOLDER })
export const newCalculatorStep = (): TeamStep => ({ ...blank('calculator', 'Calculate'), expression: '' })

/** The graph the server stores: start, the steps in order, finish, joined in one line. */
export function toGraph(flow: TeamFlow): WorkflowGraphPayload {
  const nodes: WorkflowGraphPayload['nodes'] = [
    { nodeKey: START_KEY, nodeType: 'trigger', label: 'Task', positionX: 0, positionY: 0, config: {} },
  ]
  flow.steps.forEach((s, i) => {
    const at = { positionX: 0, positionY: (i + 1) * 160 }
    if (s.kind === 'agent') {
      nodes.push({ nodeKey: s.key, nodeType: 'agent', label: s.label, ...at, config: { agentId: s.agentId, prompt: s.prompt.trim() } })
    } else if (s.kind === 'template') {
      nodes.push({ nodeKey: s.key, nodeType: 'transform', label: s.label, ...at, config: { template: s.template } })
    } else if (s.kind === 'calculator') {
      nodes.push({ nodeKey: s.key, nodeType: 'tool', label: s.label, ...at, config: { toolKey: 'calculator', expression: s.expression } })
    } else {
      nodes.push({ nodeKey: s.key, nodeType: s.raw?.nodeType ?? 'action', label: s.label, ...at, config: s.raw?.config ?? {} })
    }
  })
  nodes.push({
    nodeKey: FINISH_KEY,
    nodeType: 'output',
    label: 'Result',
    positionX: 0,
    positionY: (flow.steps.length + 1) * 160,
    config: flow.outputTemplate.trim() ? { template: flow.outputTemplate } : {},
  })
  const edges = nodes.slice(1).map((n, i) => ({
    edgeKey: `e_${nodes[i].nodeKey}_${n.nodeKey}`.slice(0, 80),
    sourceNodeKey: nodes[i].nodeKey,
    targetNodeKey: n.nodeKey,
    conditionConfig: {},
  }))
  return { nodes, edges }
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '')

/**
 * Reads a stored graph back into a chain. `straight` is false when the graph
 * branches or joins: the steps are then listed in running order, and saving
 * from this builder would join them in one line.
 */
export function fromGraph(graph: { nodes: ApiWorkflowNode[]; edges: ApiWorkflowEdge[] }): { flow: TeamFlow; straight: boolean } {
  const next = new Map<string, string[]>()
  const incoming = new Map<string, number>()
  for (const n of graph.nodes) {
    next.set(n.node_key, [])
    incoming.set(n.node_key, 0)
  }
  let straight = true
  for (const e of graph.edges) {
    if (!next.has(e.source_node_key) || !next.has(e.target_node_key)) continue
    next.get(e.source_node_key)!.push(e.target_node_key)
    incoming.set(e.target_node_key, (incoming.get(e.target_node_key) ?? 0) + 1)
    if (e.condition_config && Object.keys(e.condition_config).length > 0) straight = false
  }
  // Running order: the same level-by-level walk the server uses.
  const order: string[] = []
  const left = new Map(incoming)
  let frontier = graph.nodes.filter((n) => (left.get(n.node_key) ?? 0) === 0).map((n) => n.node_key)
  while (frontier.length > 0) {
    if (frontier.length > 1) straight = false
    order.push(...frontier)
    const following: string[] = []
    for (const key of frontier) {
      for (const to of next.get(key) ?? []) {
        left.set(to, (left.get(to) ?? 0) - 1)
        if (left.get(to) === 0) following.push(to)
      }
    }
    frontier = following
  }
  const byKey = new Map(graph.nodes.map((n) => [n.node_key, n]))
  const steps: TeamStep[] = []
  let outputTemplate = ''
  for (const key of order) {
    const n = byKey.get(key)!
    const cfg = n.config ?? {}
    const base = { key: n.node_key, label: n.label, agentId: '', prompt: '', template: '', expression: '', raw: null }
    if (n.node_type === 'trigger') continue
    if (n.node_type === 'output') {
      outputTemplate = str(cfg.template)
      continue
    }
    if (n.node_type === 'agent') steps.push({ ...base, kind: 'agent', agentId: str(cfg.agentId), prompt: str(cfg.prompt) })
    else if (n.node_type === 'transform') steps.push({ ...base, kind: 'template', template: str(cfg.template) })
    else if (n.node_type === 'tool' && (cfg.toolKey === undefined || cfg.toolKey === 'calculator'))
      steps.push({ ...base, kind: 'calculator', expression: str(cfg.expression) })
    else steps.push({ ...base, kind: 'other', raw: { nodeType: n.node_type, config: cfg } })
  }
  return { flow: { steps, outputTemplate }, straight }
}

/** What stops this team from being saved or run, in the words shown to the person. */
export function flowProblems(flow: TeamFlow, knownAgentIds?: ReadonlySet<string>): string[] {
  const problems: string[] = []
  if (flow.steps.length === 0) problems.push('Add at least one step.')
  flow.steps.forEach((s, i) => {
    const where = `Step ${i + 1} (${s.label})`
    if (s.kind === 'agent') {
      if (!s.agentId) problems.push(`${where} has no agent chosen.`)
      else if (knownAgentIds && !knownAgentIds.has(s.agentId)) problems.push(`${where} uses an agent you can no longer run.`)
    }
    if (s.kind === 'template' && !s.template.trim()) problems.push(`${where} has no text.`)
    if (s.kind === 'calculator' && !s.expression.trim()) problems.push(`${where} has nothing to calculate.`)
  })
  return problems
}

export interface PricedAgent {
  id: string
  pricing: { priceAda: number | null }
  permissions: { canEdit: boolean }
}

/**
 * What one run of the team would take from the runner's credits. Editors run
 * their own agents free, as on the server; the server has the final word.
 */
export function estimateCost(flow: TeamFlow, agents: ReadonlyMap<string, PricedAgent>, adaInrRate: number) {
  let ada = 0
  let paidSteps = 0
  for (const s of flow.steps) {
    if (s.kind !== 'agent') continue
    const a = agents.get(s.agentId)
    const price = a && !a.permissions.canEdit && a.pricing.priceAda && a.pricing.priceAda > 0 ? a.pricing.priceAda : 0
    if (price > 0) {
      ada += price
      paidSteps += 1
    }
  }
  return { ada, paidSteps, paise: Math.round(ada * adaInrRate * 100) }
}

/** What running this agent costs the person looking at it. */
export function priceLabel(agent: PricedAgent): string {
  if (agent.permissions.canEdit) return 'Yours · free to run'
  const ada = agent.pricing.priceAda
  return ada && ada > 0 ? `${ada} ADA per run` : 'Free'
}

/** The text a finished step produced, whatever shape the server stored it in. */
export function stepText(output: Record<string, unknown> | null | undefined): string {
  if (!output) return ''
  for (const key of ['text', 'result', 'value']) {
    const v = output[key]
    if (typeof v === 'string' && v) return v
    if (typeof v === 'number') return String(v)
  }
  return ''
}

export function moveStep(steps: TeamStep[], index: number, by: -1 | 1): TeamStep[] {
  const to = index + by
  if (to < 0 || to >= steps.length) return steps
  const copy = [...steps]
  ;[copy[index], copy[to]] = [copy[to], copy[index]]
  return copy
}
