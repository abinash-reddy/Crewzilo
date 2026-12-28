import crypto from 'node:crypto'
import { logger } from '../../config/logger.js'
import { auditService } from '../../services/audit.service.js'
import { AppError } from '../../utils/apiResponse.js'
import { executeWorkflowGraph } from './workflows.executor.js'
import { workflowsRepository, type WorkflowRow } from './workflows.repository.js'
import { validateWorkflowGraph, type WorkflowGraphInput } from './workflows.validator.js'

const DEFAULT_GRAPH: WorkflowGraphInput = {
  nodes: [
    {
      nodeKey: 'trigger_1',
      nodeType: 'trigger',
      label: 'Manual Trigger',
      positionX: 80,
      positionY: 120,
      config: {},
    },
  ],
  edges: [],
}

function hashSecret(secret: string): string {
  return crypto.createHash('sha256').update(secret).digest('hex')
}

/**
 * A workflow as the API returns it. The stored hash is the key that signs the
 * workflow's webhook calls, so it never leaves the server: callers only learn
 * whether a secret has been set.
 */
function toPublicWorkflow(row: WorkflowRow) {
  const { webhook_secret_hash: secretHash, ...rest } = row
  return { ...rest, has_webhook_secret: Boolean(secretHash) }
}

export class WorkflowsService {
  public async list(userId: string) {
    return (await workflowsRepository.listForUser(userId)).map(toPublicWorkflow)
  }

  public async create(
    userId: string,
    body: {
      name: string
      description?: string
      teamId?: string | null
      workspaceId?: string | null
      cronExpression?: string | null
      triggerConfig: Record<string, unknown>
      graph?: WorkflowGraphInput
    },
    ip: string | null
  ) {
    const graph = body.graph ?? DEFAULT_GRAPH
    validateWorkflowGraph(graph)
    const created = await workflowsRepository.createWorkflow({
      ownerId: userId,
      teamId: body.teamId,
      workspaceId: body.workspaceId,
      name: body.name,
      description: body.description,
      cronExpression: body.cronExpression,
      triggerConfig: body.triggerConfig,
      graph,
    })
    await auditService.logAudit({
      actorUserId: userId,
      action: 'workflow.created',
      resourceType: 'workflow',
      resourceId: created.workflow.id,
      ipAddress: ip,
      metadata: { name: created.workflow.name },
    })
    return { ...created, workflow: toPublicWorkflow(created.workflow) }
  }

  public async get(userId: string, workflowId: string) {
    const wf = await workflowsRepository.findAccessibleById(workflowId, userId)
    if (!wf) throw new AppError('Workflow not found', 404, 'WORKFLOW_NOT_FOUND')
    const version = wf.current_version_id
      ? await workflowsRepository.getVersion(wf.current_version_id)
      : await workflowsRepository.getLatestVersion(workflowId)
    const graph = version ? await workflowsRepository.getVersionGraph(version.id) : { nodes: [], edges: [] }
    const recentRuns = await workflowsRepository.listExecutions(workflowId)
    return { workflow: toPublicWorkflow(wf), version, graph, recentRuns }
  }

  public async update(
    userId: string,
    workflowId: string,
    body: {
      name?: string
      description?: string | null
      cronExpression?: string | null
      triggerConfig?: Record<string, unknown>
      graph?: WorkflowGraphInput
    }
  ) {
    const wf = await workflowsRepository.findAccessibleById(workflowId, userId)
    if (!wf) throw new AppError('Workflow not found', 404, 'WORKFLOW_NOT_FOUND')
    if (body.graph) validateWorkflowGraph(body.graph)
    const updated = await workflowsRepository.updateWorkflowDraft(workflowId, userId, body)
    return { ...updated, workflow: toPublicWorkflow(updated.workflow) }
  }

  public async publish(userId: string, workflowId: string, ip: string | null) {
    const wf = await workflowsRepository.findAccessibleById(workflowId, userId)
    if (!wf) throw new AppError('Workflow not found', 404, 'WORKFLOW_NOT_FOUND')
    const version = wf.current_version_id
      ? await workflowsRepository.getVersion(wf.current_version_id)
      : await workflowsRepository.getLatestVersion(workflowId)
    if (!version) throw new AppError('Workflow has no version to publish', 422, 'WORKFLOW_NO_VERSION')
    const graphRows = await workflowsRepository.getVersionGraph(version.id)
    validateWorkflowGraph({
      nodes: graphRows.nodes.map((n) => ({
        nodeKey: n.node_key,
        nodeType: n.node_type as WorkflowGraphInput['nodes'][number]['nodeType'],
        label: n.label,
        positionX: Number(n.position_x),
        positionY: Number(n.position_y),
        config: n.config ?? {},
      })),
      edges: graphRows.edges.map((e) => ({
        edgeKey: e.edge_key,
        sourceNodeKey: e.source_node_key,
        targetNodeKey: e.target_node_key,
        conditionConfig: e.condition_config ?? {},
      })),
    })
    const published = await workflowsRepository.publishVersion(workflowId, version.id)
    await auditService.logAudit({
      actorUserId: userId,
      action: 'workflow.published',
      resourceType: 'workflow',
      resourceId: workflowId,
      ipAddress: ip,
      metadata: { versionId: version.id, versionNumber: version.version_number },
    })
    return { workflow: toPublicWorkflow(published), versionId: version.id }
  }

  public async remove(userId: string, workflowId: string) {
    const wf = await workflowsRepository.findAccessibleById(workflowId, userId)
    if (!wf) throw new AppError('Workflow not found', 404, 'WORKFLOW_NOT_FOUND')
    await workflowsRepository.deleteWorkflow(workflowId)
    return { id: workflowId, deleted: true }
  }

  public async rotateWebhookSecret(userId: string, workflowId: string) {
    const wf = await workflowsRepository.findAccessibleById(workflowId, userId)
    if (!wf) throw new AppError('Workflow not found', 404, 'WORKFLOW_NOT_FOUND')
    const secret = `af_wh_${crypto.randomBytes(24).toString('hex')}`
    await workflowsRepository.setWebhookSecretHash(workflowId, hashSecret(secret))
    return { webhookSecret: secret }
  }

  public async run(
    userId: string,
    workflowId: string,
    triggerPayload: Record<string, unknown>,
    idempotencyKey: string | null,
    triggerType: 'manual' | 'webhook' | 'cron' = 'manual',
    options: { payWithCredits?: boolean; background?: boolean } = {}
  ) {
    const wf = await workflowsRepository.findAccessibleById(workflowId, userId)
    if (!wf) throw new AppError('Workflow not found', 404, 'WORKFLOW_NOT_FOUND')
    return this.executeWorkflow(wf.id, wf.current_version_id, userId, triggerPayload, idempotencyKey, triggerType, {
      runner: { userId, payWithCredits: options.payWithCredits === true },
      background: options.background === true,
    })
  }

  public async triggerWebhook(
    workflowId: string,
    signatureHeader: string | undefined,
    rawBody: string,
    payload: Record<string, unknown>,
    idempotencyKey: string | null
  ) {
    const wf = await workflowsRepository.findById(workflowId)
    if (!wf || !wf.webhook_secret_hash) {
      throw new AppError('Workflow webhook is not configured', 404, 'WEBHOOK_NOT_FOUND')
    }
    if (!signatureHeader) {
      throw new AppError('Missing X-AgentForge-Signature header', 401, 'WEBHOOK_SIGNATURE_MISSING')
    }
    const provided = Buffer.from(signatureHeader.replace(/^sha256=/, ''), 'hex')
    const expected = Buffer.from(
      crypto.createHmac('sha256', wf.webhook_secret_hash).update(rawBody).digest('hex'),
      'hex'
    )
    if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
      throw new AppError('Invalid webhook signature', 401, 'WEBHOOK_SIGNATURE_INVALID')
    }
    return this.executeWorkflow(wf.id, wf.current_version_id, wf.owner_id, payload, idempotencyKey, 'webhook')
  }

  private async executeWorkflow(
    workflowId: string,
    versionId: string | null,
    userId: string,
    triggerPayload: Record<string, unknown>,
    idempotencyKey: string | null,
    triggerType: string,
    options: { runner?: { userId: string; payWithCredits: boolean }; background?: boolean } = {}
  ) {
    if (idempotencyKey) {
      const existing = await workflowsRepository.findExecutionByIdempotency(workflowId, idempotencyKey)
      if (existing) {
        return workflowsRepository.getExecutionWithSteps(workflowId, existing.id)
      }
    }
    const version = versionId
      ? await workflowsRepository.getVersion(versionId)
      : await workflowsRepository.getLatestVersion(workflowId)
    if (!version) throw new AppError('Workflow version not found', 422, 'WORKFLOW_NO_VERSION')
    const { nodes, edges } = await workflowsRepository.getVersionGraph(version.id)
    const execution = await workflowsRepository.createExecution({
      workflowId,
      versionId: version.id,
      userId,
      triggerType,
      idempotencyKey,
      triggerPayload,
    })
    const work = () =>
      executeWorkflowGraph({ executionId: execution.id, nodes, edges, triggerPayload, runner: options.runner })
    if (!options.background) return work()
    // The caller follows progress through GET .../runs/:runId; a crash in the
    // graph still closes the run instead of leaving it "running" for ever.
    void work().catch(async (err: unknown) => {
      logger.error({ err, executionId: execution.id }, 'Background workflow run failed')
      await workflowsRepository
        .finishExecution(execution.id, 'failed', 0, 0, 0, err instanceof Error ? err.message : 'Workflow run failed')
        .catch(() => undefined)
    })
    return { run: execution, steps: [] }
  }

  public async listRuns(userId: string, workflowId: string) {
    const wf = await workflowsRepository.findAccessibleById(workflowId, userId)
    if (!wf) throw new AppError('Workflow not found', 404, 'WORKFLOW_NOT_FOUND')
    return workflowsRepository.listExecutions(workflowId)
  }

  public async getRun(userId: string, workflowId: string, runId: string) {
    const wf = await workflowsRepository.findAccessibleById(workflowId, userId)
    if (!wf) throw new AppError('Workflow not found', 404, 'WORKFLOW_NOT_FOUND')
    const found = await workflowsRepository.getExecutionWithSteps(workflowId, runId)
    if (!found) throw new AppError('Workflow run not found', 404, 'WORKFLOW_RUN_NOT_FOUND')
    return found
  }
}

export const workflowsService = new WorkflowsService()
