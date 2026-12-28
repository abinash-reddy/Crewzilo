import { authorizedRequest } from '@/features/auth/api/authorizedRequest'

export interface WorkflowGraphPayload {
  nodes: Array<{
    nodeKey: string
    nodeType: 'trigger' | 'agent' | 'tool' | 'condition' | 'transform' | 'http' | 'delay' | 'action' | 'output'
    label: string
    positionX: number
    positionY: number
    config: Record<string, unknown>
  }>
  edges: Array<{
    edgeKey: string
    sourceNodeKey: string
    targetNodeKey: string
    conditionConfig: Record<string, unknown>
  }>
}

export interface ApiWorkflow {
  id: string
  name: string
  description: string | null
  status: 'draft' | 'published' | 'paused' | 'archived'
  cron_expression: string | null
  current_version_id: string | null
  owner_id: string
  updated_at: string
}

/** Graph rows as the server stores them (GET /workflows/:id). */
export interface ApiWorkflowNode {
  node_key: string
  node_type: WorkflowGraphPayload['nodes'][number]['nodeType']
  label: string
  position_x: number | string
  position_y: number | string
  config: Record<string, unknown> | null
}

export interface ApiWorkflowEdge {
  edge_key: string
  source_node_key: string
  target_node_key: string
  condition_config: Record<string, unknown> | null
}

export interface ApiWorkflowRun {
  id: string
  workflow_id: string
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled'
  trigger_type: string
  total_cost_paise: string
  total_cost_lovelace: string
  duration_ms: number | null
  error_message: string | null
  created_at: string
}

export interface ApiWorkflowStep {
  id: string
  node_key: string
  status: 'queued' | 'running' | 'completed' | 'failed' | 'skipped'
  attempt: number
  cost_paise: string
  cost_lovelace: string
  output_summary: Record<string, unknown>
  error_message: string | null
  duration_ms: number | null
}

export const workflowsApi = {
  list() {
    return authorizedRequest<{ workflows: ApiWorkflow[] }>('/workflows')
  },
  create(input: { name: string; description?: string; graph?: WorkflowGraphPayload }) {
    return authorizedRequest<{ workflow: ApiWorkflow }>('/workflows', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  get(workflowId: string) {
    return authorizedRequest<{
      workflow: ApiWorkflow
      graph: { nodes: ApiWorkflowNode[]; edges: ApiWorkflowEdge[] }
      recentRuns: ApiWorkflowRun[]
    }>(`/workflows/${workflowId}`)
  },
  update(workflowId: string, input: { name?: string; description?: string; graph?: WorkflowGraphPayload }) {
    return authorizedRequest<{ workflow: ApiWorkflow }>(`/workflows/${workflowId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
  },
  publish(workflowId: string) {
    return authorizedRequest<{ workflow: ApiWorkflow; versionId: string }>(`/workflows/${workflowId}/publish`, {
      method: 'POST',
    })
  },
  remove(workflowId: string) {
    return authorizedRequest<{ id: string; deleted: boolean }>(`/workflows/${workflowId}`, { method: 'DELETE' })
  },
  /**
   * Starts a run. With `background` the server answers at once and the steps
   * are followed through `getRun`. Paid agent steps only run when
   * `payWithCredits` is set: the server never spends credits unasked.
   */
  run(
    workflowId: string,
    input: Record<string, unknown> = {},
    options: { idempotencyKey?: string; payWithCredits?: boolean; background?: boolean } = {}
  ) {
    return authorizedRequest<{ run: ApiWorkflowRun; steps: ApiWorkflowStep[] }>(`/workflows/${workflowId}/run`, {
      method: 'POST',
      headers: options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : undefined,
      body: JSON.stringify({
        input,
        payWithCredits: options.payWithCredits === true,
        background: options.background === true,
      }),
    })
  },
  getRun(workflowId: string, runId: string) {
    return authorizedRequest<{ run: ApiWorkflowRun; steps: ApiWorkflowStep[] }>(`/workflows/${workflowId}/runs/${runId}`)
  },
}
