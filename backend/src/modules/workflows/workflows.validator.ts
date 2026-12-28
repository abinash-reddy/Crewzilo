import { z } from 'zod'
import { AppError } from '../../utils/apiResponse.js'

export const WORKFLOW_NODE_TYPES = [
  'trigger',
  'agent',
  'tool',
  'condition',
  'transform',
  'http',
  'delay',
  'action',
  'output',
] as const

export type WorkflowNodeType = (typeof WORKFLOW_NODE_TYPES)[number]

export const workflowNodeSchema = z.object({
  nodeKey: z.string().trim().min(1).max(80),
  nodeType: z.enum(WORKFLOW_NODE_TYPES),
  label: z.string().trim().min(1).max(140),
  positionX: z.number().finite().default(0),
  positionY: z.number().finite().default(0),
  config: z.record(z.unknown()).default({}),
})

export const workflowEdgeSchema = z.object({
  edgeKey: z.string().trim().min(1).max(80),
  sourceNodeKey: z.string().trim().min(1).max(80),
  targetNodeKey: z.string().trim().min(1).max(80),
  conditionConfig: z.record(z.unknown()).default({}),
})

export const workflowGraphSchema = z.object({
  nodes: z.array(workflowNodeSchema).min(1, 'Workflow must have at least one node').max(100),
  edges: z.array(workflowEdgeSchema).max(250).default([]),
})

export type WorkflowNodeInput = z.infer<typeof workflowNodeSchema>
export type WorkflowEdgeInput = z.infer<typeof workflowEdgeSchema>
export type WorkflowGraphInput = z.infer<typeof workflowGraphSchema>

export const createWorkflowBodySchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    description: z.string().trim().max(2000).optional(),
    teamId: z.string().uuid().optional().nullable(),
    workspaceId: z.string().uuid().optional().nullable(),
    cronExpression: z.string().trim().max(80).optional().nullable(),
    triggerConfig: z.record(z.unknown()).default({}),
    graph: workflowGraphSchema.optional(),
  })
  .strict()

export const updateWorkflowBodySchema = z
  .object({
    name: z.string().trim().min(1).max(160).optional(),
    description: z.string().trim().max(2000).optional().nullable(),
    cronExpression: z.string().trim().max(80).optional().nullable(),
    triggerConfig: z.record(z.unknown()).optional(),
    graph: workflowGraphSchema.optional(),
  })
  .strict()

export const runWorkflowBodySchema = z
  .object({
    input: z.record(z.unknown()).default({}),
    /** Lets paid agent steps spend the runner's credits. Off unless asked for. */
    payWithCredits: z.boolean().default(false),
    /** Return at once and let the caller follow the run through GET .../runs/:id. */
    background: z.boolean().default(false),
  })
  .strict()

export const workflowIdParamsSchema = z.object({ workflowId: z.string().uuid() })
export const workflowRunParamsSchema = z.object({
  workflowId: z.string().uuid(),
  runId: z.string().uuid(),
})

/**
 * Validates that the workflow graph is:
 * 1. Contains unique node keys & edge keys
 * 2. Has exactly one `trigger` node
 * 3. Every edge connects existing nodes (no self-loops)
 * 4. Acyclic (DAG via Kahn's algorithm), returning topological levels
 * 5. Every non-trigger node is reachable from the trigger node
 */
export function validateWorkflowGraph(graph: WorkflowGraphInput): string[][] {
  const nodeMap = new Map<string, WorkflowNodeInput>()
  for (const n of graph.nodes) {
    if (nodeMap.has(n.nodeKey)) {
      throw new AppError(`Duplicate node key '${n.nodeKey}'`, 422, 'WORKFLOW_INVALID_GRAPH')
    }
    nodeMap.set(n.nodeKey, n)
  }

  const triggers = graph.nodes.filter((n) => n.nodeType === 'trigger')
  if (triggers.length !== 1) {
    throw new AppError(
      `Workflow must have exactly one trigger node (found ${triggers.length})`,
      422,
      'WORKFLOW_INVALID_TRIGGER'
    )
  }

  const edgeKeys = new Set<string>()
  const adj = new Map<string, string[]>()
  const inDegree = new Map<string, number>()
  for (const key of nodeMap.keys()) {
    adj.set(key, [])
    inDegree.set(key, 0)
  }

  for (const e of graph.edges) {
    if (edgeKeys.has(e.edgeKey)) {
      throw new AppError(`Duplicate edge key '${e.edgeKey}'`, 422, 'WORKFLOW_INVALID_GRAPH')
    }
    edgeKeys.add(e.edgeKey)
    if (!nodeMap.has(e.sourceNodeKey) || !nodeMap.has(e.targetNodeKey)) {
      throw new AppError(
        `Edge '${e.edgeKey}' references an unknown node`,
        422,
        'WORKFLOW_INVALID_GRAPH'
      )
    }
    if (e.sourceNodeKey === e.targetNodeKey) {
      throw new AppError(
        `Self-loop on node '${e.sourceNodeKey}' is not allowed`,
        422,
        'WORKFLOW_CYCLE_DETECTED'
      )
    }
    adj.get(e.sourceNodeKey)!.push(e.targetNodeKey)
    inDegree.set(e.targetNodeKey, (inDegree.get(e.targetNodeKey) ?? 0) + 1)
  }

  // Kahn's topological sort grouped into parallel execution levels
  let frontier = Array.from(nodeMap.keys()).filter((k) => (inDegree.get(k) ?? 0) === 0)
  const levels: string[][] = []
  let visitedCount = 0

  while (frontier.length > 0) {
    levels.push(frontier)
    const next: string[] = []
    for (const u of frontier) {
      visitedCount += 1
      for (const v of adj.get(u) ?? []) {
        const deg = (inDegree.get(v) ?? 0) - 1
        inDegree.set(v, deg)
        if (deg === 0) next.push(v)
      }
    }
    frontier = next
  }

  if (visitedCount !== nodeMap.size) {
    throw new AppError(
      'Workflow graph contains a cycle and cannot be executed',
      422,
      'WORKFLOW_CYCLE_DETECTED'
    )
  }

  // Reachability check from the single trigger node
  const triggerKey = triggers[0].nodeKey
  const reachable = new Set<string>([triggerKey])
  const queue = [triggerKey]
  while (queue.length > 0) {
    const cur = queue.shift()!
    for (const nxt of adj.get(cur) ?? []) {
      if (!reachable.has(nxt)) {
        reachable.add(nxt)
        queue.push(nxt)
      }
    }
  }
  for (const key of nodeMap.keys()) {
    if (!reachable.has(key)) {
      throw new AppError(
        `Node '${key}' is disconnected from the workflow trigger`,
        422,
        'WORKFLOW_DISCONNECTED_NODE'
      )
    }
  }

  return levels
}
