import type { PoolClient, QueryResultRow } from 'pg'
import { dbPool, withTransaction } from '../../config/database.js'
import type { WorkflowEdgeInput, WorkflowGraphInput, WorkflowNodeInput } from './workflows.validator.js'

export interface WorkflowRow {
  id: string
  owner_id: string
  team_id: string | null
  workspace_id: string | null
  name: string
  description: string | null
  status: 'draft' | 'published' | 'paused' | 'archived'
  trigger_config: Record<string, unknown>
  current_version_id: string | null
  webhook_secret_hash: string | null
  cron_expression: string | null
  next_run_at: string | null
  created_at: string
  updated_at: string
}

export interface WorkflowVersionRow {
  id: string
  workflow_id: string
  version_number: number
  status: 'draft' | 'published' | 'archived'
  definition_jsonb: Record<string, unknown>
  created_by: string | null
  created_at: string
}

export interface WorkflowNodeRow {
  id: string
  workflow_version_id: string
  node_key: string
  node_type: string
  label: string
  position_x: string
  position_y: string
  config: Record<string, unknown>
}

export interface WorkflowEdgeRow {
  id: string
  workflow_version_id: string
  edge_key: string
  source_node_key: string
  target_node_key: string
  condition_config: Record<string, unknown>
}

export interface WorkflowExecutionRow {
  id: string
  workflow_id: string
  workflow_version_id: string | null
  triggered_by_user_id: string
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled'
  trigger_type: string
  idempotency_key: string | null
  trigger_payload_summary: Record<string, unknown>
  total_cost_paise: string
  total_cost_lovelace: string
  started_at: string | null
  completed_at: string | null
  duration_ms: number | null
  error_message: string | null
  created_at: string
}

export interface WorkflowExecutionStepRow {
  id: string
  workflow_execution_id: string
  node_key: string
  agent_execution_id: string | null
  status: 'queued' | 'running' | 'completed' | 'failed' | 'skipped'
  attempt: number
  cost_paise: string
  cost_lovelace: string
  input_summary: Record<string, unknown>
  output_summary: Record<string, unknown>
  error_message: string | null
  started_at: string | null
  completed_at: string | null
  duration_ms: number | null
}

class WorkflowsRepository {
  private query<T extends QueryResultRow>(sql: string, params: unknown[] = [], client?: PoolClient) {
    return (client ?? dbPool).query<T>(sql, params)
  }

  public async listForUser(userId: string): Promise<WorkflowRow[]> {
    const res = await this.query<WorkflowRow>(
      `SELECT DISTINCT w.* FROM workflows w
       LEFT JOIN team_members tm ON tm.team_id = w.team_id AND tm.user_id = $1 AND tm.membership_status = 'active'
       WHERE w.owner_id = $1 OR tm.user_id = $1
       ORDER BY w.updated_at DESC`,
      [userId]
    )
    return res.rows
  }

  public async findById(id: string): Promise<WorkflowRow | null> {
    const res = await this.query<WorkflowRow>('SELECT * FROM workflows WHERE id = $1', [id])
    return res.rows[0] ?? null
  }

  public async findAccessibleById(id: string, userId: string): Promise<WorkflowRow | null> {
    const res = await this.query<WorkflowRow>(
      `SELECT w.* FROM workflows w
       LEFT JOIN team_members tm ON tm.team_id = w.team_id AND tm.user_id = $2 AND tm.membership_status = 'active'
       WHERE w.id = $1 AND (w.owner_id = $2 OR tm.user_id = $2)
       LIMIT 1`,
      [id, userId]
    )
    return res.rows[0] ?? null
  }

  public async createWorkflow(input: {
    ownerId: string
    teamId?: string | null
    workspaceId?: string | null
    name: string
    description?: string
    cronExpression?: string | null
    triggerConfig: Record<string, unknown>
    graph: WorkflowGraphInput
  }): Promise<{ workflow: WorkflowRow; version: WorkflowVersionRow }> {
    return withTransaction(async (client) => {
      const wfRes = await this.query<WorkflowRow>(
        `INSERT INTO workflows (owner_id, team_id, workspace_id, name, description, cron_expression, trigger_config)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
         RETURNING *`,
        [
          input.ownerId,
          input.teamId ?? null,
          input.workspaceId ?? null,
          input.name,
          input.description ?? null,
          input.cronExpression ?? null,
          JSON.stringify(input.triggerConfig),
        ],
        client
      )
      const wf = wfRes.rows[0]
      const version = await this.insertVersionWithGraph(client, wf.id, 1, 'draft', input.ownerId, input.graph)
      const updated = await this.query<WorkflowRow>(
        'UPDATE workflows SET current_version_id = $2 WHERE id = $1 RETURNING *',
        [wf.id, version.id],
        client
      )
      return { workflow: updated.rows[0], version }
    })
  }

  public async insertVersionWithGraph(
    client: PoolClient,
    workflowId: string,
    versionNumber: number,
    status: 'draft' | 'published',
    createdBy: string,
    graph: WorkflowGraphInput
  ): Promise<WorkflowVersionRow> {
    const vRes = await this.query<WorkflowVersionRow>(
      `INSERT INTO workflow_versions (workflow_id, version_number, status, definition_jsonb, created_by)
       VALUES ($1, $2, $3, $4::jsonb, $5)
       RETURNING *`,
      [workflowId, versionNumber, status, JSON.stringify(graph), createdBy],
      client
    )
    const version = vRes.rows[0]
    await this.replaceVersionNodesAndEdges(client, version.id, graph.nodes, graph.edges)
    return version
  }

  public async replaceVersionNodesAndEdges(
    client: PoolClient,
    versionId: string,
    nodes: WorkflowNodeInput[],
    edges: WorkflowEdgeInput[]
  ): Promise<void> {
    await this.query('DELETE FROM workflow_edges WHERE workflow_version_id = $1', [versionId], client)
    await this.query('DELETE FROM workflow_nodes WHERE workflow_version_id = $1', [versionId], client)
    for (const n of nodes) {
      await this.query(
        `INSERT INTO workflow_nodes (workflow_version_id, node_key, node_type, label, position_x, position_y, config)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
        [versionId, n.nodeKey, n.nodeType, n.label, n.positionX, n.positionY, JSON.stringify(n.config)],
        client
      )
    }
    for (const e of edges) {
      await this.query(
        `INSERT INTO workflow_edges (workflow_version_id, edge_key, source_node_key, target_node_key, condition_config)
         VALUES ($1, $2, $3, $4, $5::jsonb)`,
        [versionId, e.edgeKey, e.sourceNodeKey, e.targetNodeKey, JSON.stringify(e.conditionConfig)],
        client
      )
    }
  }

  public async getVersion(versionId: string): Promise<WorkflowVersionRow | null> {
    const res = await this.query<WorkflowVersionRow>(
      'SELECT * FROM workflow_versions WHERE id = $1',
      [versionId]
    )
    return res.rows[0] ?? null
  }

  public async getLatestVersion(workflowId: string): Promise<WorkflowVersionRow | null> {
    const res = await this.query<WorkflowVersionRow>(
      'SELECT * FROM workflow_versions WHERE workflow_id = $1 ORDER BY version_number DESC LIMIT 1',
      [workflowId]
    )
    return res.rows[0] ?? null
  }

  public async getVersionGraph(versionId: string): Promise<{
    nodes: WorkflowNodeRow[]
    edges: WorkflowEdgeRow[]
  }> {
    const [nodesRes, edgesRes] = await Promise.all([
      this.query<WorkflowNodeRow>('SELECT * FROM workflow_nodes WHERE workflow_version_id = $1', [versionId]),
      this.query<WorkflowEdgeRow>('SELECT * FROM workflow_edges WHERE workflow_version_id = $1', [versionId]),
    ])
    return { nodes: nodesRes.rows, edges: edgesRes.rows }
  }

  public async updateWorkflowDraft(
    workflowId: string,
    userId: string,
    patch: {
      name?: string
      description?: string | null
      cronExpression?: string | null
      triggerConfig?: Record<string, unknown>
      graph?: WorkflowGraphInput
    }
  ): Promise<{ workflow: WorkflowRow; version: WorkflowVersionRow | null }> {
    return withTransaction(async (client) => {
      const sets: string[] = [`updated_at = (NOW() AT TIME ZONE 'UTC')`]
      const params: unknown[] = [workflowId]
      const add = (col: string, val: unknown, cast = '') => {
        params.push(val)
        sets.push(`${col} = $${params.length}${cast}`)
      }
      if (patch.name !== undefined) add('name', patch.name)
      if (patch.description !== undefined) add('description', patch.description)
      if (patch.cronExpression !== undefined) add('cron_expression', patch.cronExpression)
      if (patch.triggerConfig !== undefined) add('trigger_config', JSON.stringify(patch.triggerConfig), '::jsonb')

      const wfRes = await this.query<WorkflowRow>(
        `UPDATE workflows SET ${sets.join(', ')} WHERE id = $1 RETURNING *`,
        params,
        client
      )
      const wf = wfRes.rows[0]
      let version = wf.current_version_id ? await this.getVersion(wf.current_version_id) : null

      if (patch.graph) {
        if (version && version.status === 'draft') {
          await this.query(
            'UPDATE workflow_versions SET definition_jsonb = $2::jsonb WHERE id = $1',
            [version.id, JSON.stringify(patch.graph)],
            client
          )
          await this.replaceVersionNodesAndEdges(client, version.id, patch.graph.nodes, patch.graph.edges)
          version = (await this.getVersion(version.id)) ?? version
        } else {
          const latest = await this.getLatestVersion(workflowId)
          const nextNum = (latest?.version_number ?? 0) + 1
          version = await this.insertVersionWithGraph(client, workflowId, nextNum, 'draft', userId, patch.graph)
          await this.query(
            'UPDATE workflows SET current_version_id = $2 WHERE id = $1',
            [workflowId, version.id],
            client
          )
        }
      }
      return { workflow: wf, version }
    })
  }

  public async publishVersion(workflowId: string, versionId: string): Promise<WorkflowRow> {
    return withTransaction(async (client) => {
      await this.query(
        `UPDATE workflow_versions SET status = 'published' WHERE id = $1 AND workflow_id = $2`,
        [versionId, workflowId],
        client
      )
      const res = await this.query<WorkflowRow>(
        `UPDATE workflows
           SET status = 'published', current_version_id = $2, updated_at = (NOW() AT TIME ZONE 'UTC')
         WHERE id = $1 RETURNING *`,
        [workflowId, versionId],
        client
      )
      return res.rows[0]
    })
  }

  public async setWebhookSecretHash(workflowId: string, hash: string): Promise<void> {
    await this.query(
      `UPDATE workflows SET webhook_secret_hash = $2, updated_at = (NOW() AT TIME ZONE 'UTC') WHERE id = $1`,
      [workflowId, hash]
    )
  }

  public async deleteWorkflow(workflowId: string): Promise<boolean> {
    const res = await this.query('DELETE FROM workflows WHERE id = $1', [workflowId])
    return (res.rowCount ?? 0) > 0
  }

  public async findExecutionByIdempotency(
    workflowId: string,
    idempotencyKey: string
  ): Promise<WorkflowExecutionRow | null> {
    const res = await this.query<WorkflowExecutionRow>(
      'SELECT * FROM workflow_executions WHERE workflow_id = $1 AND idempotency_key = $2 LIMIT 1',
      [workflowId, idempotencyKey]
    )
    return res.rows[0] ?? null
  }

  public async createExecution(input: {
    workflowId: string
    versionId: string | null
    userId: string
    triggerType: string
    idempotencyKey: string | null
    triggerPayload: Record<string, unknown>
  }): Promise<WorkflowExecutionRow> {
    const res = await this.query<WorkflowExecutionRow>(
      `INSERT INTO workflow_executions (
         workflow_id, workflow_version_id, triggered_by_user_id, status,
         trigger_type, idempotency_key, trigger_payload_summary, started_at
       )
       VALUES ($1, $2, $3, 'running', $4, $5, $6::jsonb, (NOW() AT TIME ZONE 'UTC'))
       RETURNING *`,
      [
        input.workflowId,
        input.versionId,
        input.userId,
        input.triggerType,
        input.idempotencyKey,
        JSON.stringify(input.triggerPayload),
      ]
    )
    return res.rows[0]
  }

  public async insertExecutionStep(input: {
    executionId: string
    nodeKey: string
    status: 'completed' | 'failed' | 'skipped'
    attempt: number
    costPaise: number
    costLovelace: number
    inputSummary: Record<string, unknown>
    outputSummary: Record<string, unknown>
    errorMessage: string | null
    durationMs: number
  }): Promise<WorkflowExecutionStepRow> {
    const res = await this.query<WorkflowExecutionStepRow>(
      `INSERT INTO workflow_execution_steps (
         workflow_execution_id, node_key, status, attempt, cost_paise, cost_lovelace,
         input_summary, output_summary, error_message, started_at, completed_at, duration_ms
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, (NOW() AT TIME ZONE 'UTC'), (NOW() AT TIME ZONE 'UTC'), $10)
       RETURNING *`,
      [
        input.executionId,
        input.nodeKey,
        input.status,
        input.attempt,
        input.costPaise,
        input.costLovelace,
        JSON.stringify(input.inputSummary),
        JSON.stringify(input.outputSummary),
        input.errorMessage,
        input.durationMs,
      ]
    )
    return res.rows[0]
  }

  public async finishExecution(
    executionId: string,
    status: 'completed' | 'failed',
    totalCostPaise: number,
    totalCostLovelace: number,
    durationMs: number,
    errorMessage: string | null
  ): Promise<WorkflowExecutionRow> {
    const res = await this.query<WorkflowExecutionRow>(
      `UPDATE workflow_executions
         SET status = $2,
             total_cost_paise = $3,
             total_cost_lovelace = $4,
             duration_ms = $5,
             error_message = $6,
             completed_at = (NOW() AT TIME ZONE 'UTC')
       WHERE id = $1
       RETURNING *`,
      [executionId, status, totalCostPaise, totalCostLovelace, durationMs, errorMessage]
    )
    return res.rows[0]
  }

  public async listExecutions(workflowId: string): Promise<WorkflowExecutionRow[]> {
    const res = await this.query<WorkflowExecutionRow>(
      'SELECT * FROM workflow_executions WHERE workflow_id = $1 ORDER BY created_at DESC LIMIT 50',
      [workflowId]
    )
    return res.rows
  }

  public async getExecutionWithSteps(workflowId: string, runId: string) {
    const runRes = await this.query<WorkflowExecutionRow>(
      'SELECT * FROM workflow_executions WHERE id = $1 AND workflow_id = $2',
      [runId, workflowId]
    )
    const run = runRes.rows[0] ?? null
    if (!run) return null
    const stepsRes = await this.query<WorkflowExecutionStepRow>(
      'SELECT * FROM workflow_execution_steps WHERE workflow_execution_id = $1 ORDER BY started_at ASC',
      [runId]
    )
    return { run, steps: stepsRes.rows }
  }
}

export const workflowsRepository = new WorkflowsRepository()
