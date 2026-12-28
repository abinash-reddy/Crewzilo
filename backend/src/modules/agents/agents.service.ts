import { AppError } from '../../utils/apiResponse.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { authRepository } from '../auth/auth.repository.js'
import {
  assertCanCreateIn,
  computePermissions,
  loadViewableAgent,
  requireNotArchived,
  requirePermission,
  resolveAccess,
} from './agents.access.js'
import { toAgentDto, toPublishingRecordDto, toToolDto } from './agents.dto.js'
import { agentsRepository } from './agents.repository.js'
import { assertNoSecrets } from './agents.sanitize.js'
import { toDbVisibility, type AgentRow, type ApiVisibility } from './agents.types.js'
import type {
  CreateAgentBody,
  ListAgentsQuery,
  UpdateAgentBody,
  UpdateToolsBody,
} from './agents.validator.js'

/** Fields a listing needs before it may be published (mirrors the studio's checks). */
export function publishRequirements(agent: AgentRow, systemPrompt: string | null | undefined, hasVersion: boolean) {
  const missing: string[] = []
  if (agent.name.trim().length < 2) missing.push('name')
  if (agent.short_description.trim().length < 10) missing.push('shortDescription (min 10 characters)')
  if ((agent.full_description ?? '').trim().length < 15) missing.push('fullDescription (min 15 characters)')
  if (!agent.category_id) missing.push('category')
  if (agent.tags.length === 0) missing.push('tags (at least 1)')
  if (agent.visibility === 'private') missing.push('visibility (private agents cannot be published)')
  if (!hasVersion) missing.push('version (create a version first)')
  else if ((systemPrompt ?? '').trim().length < 15) missing.push('version systemPrompt (min 15 characters)')
  return missing
}

export class AgentsService {
  private async dto(agentId: string, userId: string) {
    const agent = await agentsRepository.findById(agentId)
    if (!agent) throw new AppError('Agent not found', 404, 'AGENT_NOT_FOUND')
    const access = await resolveAccess(agent, userId)
    return toAgentDto(agent, access.permissions)
  }

  private async assertCategory(categoryId: string | null | undefined) {
    if (categoryId && !(await agentsRepository.categoryExists(categoryId))) {
      throw new AppError('Category not found', 400, 'CATEGORY_NOT_FOUND')
    }
  }

  private assertVisibilityFits(visibility: ApiVisibility | undefined, workspaceId: string | null) {
    if (visibility === 'team' && !workspaceId) {
      throw new AppError(
        'Team visibility needs a workspace: create the agent in a team workspace or choose another visibility',
        400,
        'TEAM_VISIBILITY_REQUIRES_WORKSPACE'
      )
    }
  }

  public listCategories() {
    return agentsRepository.listCategories().then((rows) =>
      rows.map((c) => ({ id: c.id, name: c.name, slug: c.slug, description: c.description }))
    )
  }

  public async list(userId: string, q: ListAgentsQuery) {
    const [{ rows, total }, roleMap] = await Promise.all([
      agentsRepository.listManaged(userId, q),
      authRepository.getRolePermissionMap(),
    ])
    const items = rows.map((row) =>
      toAgentDto(
        row,
        computePermissions(row, userId, row.access_role, row.access_role ? roleMap[row.access_role] ?? [] : [])
      )
    )
    return { items, meta: buildPaginationMeta(q, total) }
  }

  public async get(agentId: string, userId: string) {
    const access = await loadViewableAgent(agentId, userId)
    return toAgentDto(access.agent, access.permissions)
  }

  public async create(userId: string, body: CreateAgentBody) {
    const workspaceId = body.workspaceId ?? null
    this.assertVisibilityFits(body.visibility, workspaceId)
    if (body.config) assertNoSecrets(body.config, 'config')
    await this.assertCategory(body.categoryId)
    const teamId = workspaceId ? await assertCanCreateIn(workspaceId, userId) : null

    const agentId = await agentsRepository.run(async (client) => {
      const id = await agentsRepository.insert(client, {
        ...body,
        visibility: toDbVisibility(body.visibility),
        ownerId: userId,
        workspaceId,
      })
      await agentsRepository.audit(client, {
        actorUserId: userId,
        teamId,
        action: 'agent.created',
        agentId: id,
        metadata: { name: body.name, visibility: body.visibility, workspaceId },
      })
      return id
    })
    return this.dto(agentId, userId)
  }

  public async update(agentId: string, userId: string, body: UpdateAgentBody) {
    const access = await loadViewableAgent(agentId, userId)
    requirePermission(access, 'canEdit')
    requireNotArchived(access)
    const { agent } = access

    if (body.visibility !== undefined && toDbVisibility(body.visibility) !== agent.visibility) {
      // Becoming (or ceasing to be) public must go through publish/unpublish.
      if (agent.status === 'published') {
        throw new AppError(
          'Unpublish the agent before changing its visibility',
          409,
          'AGENT_PUBLISHED_VISIBILITY_LOCKED'
        )
      }
      this.assertVisibilityFits(body.visibility, agent.workspace_id)
    }
    if (body.config) assertNoSecrets(body.config, 'config')
    await this.assertCategory(body.categoryId)

    await agentsRepository.run(async (client) => {
      await agentsRepository.update(client, agentId, {
        ...body,
        visibility: body.visibility ? toDbVisibility(body.visibility) : undefined,
      })
      await agentsRepository.audit(client, {
        actorUserId: userId,
        teamId: agent.team_id,
        action: 'agent.updated',
        agentId,
        metadata: { fields: Object.keys(body).filter((k) => body[k as keyof UpdateAgentBody] !== undefined) },
      })
    })
    return this.dto(agentId, userId)
  }

  public async delete(agentId: string, userId: string) {
    const access = await loadViewableAgent(agentId, userId)
    requirePermission(access, 'canDelete')
    const { agent } = access
    if (agent.status === 'published') {
      throw new AppError('Unpublish or archive the agent before deleting it', 409, 'AGENT_PUBLISHED')
    }
    const historyError = new AppError(
      'This agent has execution or payment history and cannot be deleted. Archive it instead.',
      409,
      'AGENT_HAS_HISTORY'
    )
    if ((await agentsRepository.countHistory(agentId)) > 0) throw historyError

    try {
      await agentsRepository.run(async (client) => {
        await agentsRepository.lock(client, agentId)
        await agentsRepository.delete(client, agentId)
        await agentsRepository.audit(client, {
          actorUserId: userId,
          teamId: agent.team_id,
          action: 'agent.deleted',
          agentId,
          metadata: { name: agent.name },
        })
      })
    } catch (err) {
      // History written between the check and the delete: the RESTRICT FK wins.
      if ((err as { code?: string }).code === '23503') throw historyError
      throw err
    }
    return { deleted: true }
  }

  public async archive(agentId: string, userId: string, notes?: string) {
    const access = await loadViewableAgent(agentId, userId)
    requirePermission(access, 'canPublish')
    requireNotArchived(access)

    await agentsRepository.run(async (client) => {
      await agentsRepository.lock(client, agentId)
      const fresh = await agentsRepository.findById(agentId, client)
      if (!fresh || fresh.status === 'archived') {
        throw new AppError('Agent is already archived', 409, 'AGENT_ARCHIVED')
      }
      await agentsRepository.setStatus(client, agentId, 'archived')
      await agentsRepository.insertPublishingRecord(client, {
        agentId,
        versionId: fresh.current_published_version_id,
        actorUserId: userId,
        action: 'archived',
        notes,
      })
      await agentsRepository.audit(client, {
        actorUserId: userId,
        teamId: fresh.team_id,
        action: 'agent.archived',
        agentId,
        metadata: { previousStatus: fresh.status },
      })
    })
    return this.dto(agentId, userId)
  }

  /**
   * Copies listing fields, working configuration and tools into a new private
   * draft. Versions, reviews, favourites, history and statistics are not copied.
   * Needs edit rights on the source, because the copy exposes its configuration.
   */
  public async duplicate(
    agentId: string,
    userId: string,
    body: { name?: string; workspaceId?: string | null }
  ) {
    const access = await loadViewableAgent(agentId, userId)
    requirePermission(access, 'canEdit')
    const source = access.agent
    const workspaceId = body.workspaceId === undefined ? source.workspace_id : body.workspaceId
    const teamId = workspaceId ? await assertCanCreateIn(workspaceId, userId) : null
    const name = (body.name ?? `${source.name} (Copy)`).slice(0, 140)
    const tools = await agentsRepository.listTools(agentId)

    const copyId = await agentsRepository.run(async (client) => {
      const id = await agentsRepository.insert(client, {
        name,
        shortDescription: source.short_description,
        fullDescription: source.full_description,
        categoryId: source.category_id,
        tags: source.tags,
        iconName: source.icon_name,
        visibility: 'private',
        config: source.model_config_ref ?? {},
        pricing: source.pricing_config ?? {},
        ownerId: userId,
        workspaceId,
      })
      await agentsRepository.replaceTools(
        client,
        id,
        tools.map((t) => ({
          toolKey: t.tool_key,
          toolName: t.tool_name,
          description: t.description,
          isEnabled: t.is_enabled,
          config: t.config ?? {},
        }))
      )
      await agentsRepository.audit(client, {
        actorUserId: userId,
        teamId,
        action: 'agent.duplicated',
        agentId: id,
        metadata: { sourceAgentId: agentId },
      })
      return id
    })
    return this.dto(copyId, userId)
  }

  public async getTools(agentId: string, userId: string) {
    const access = await loadViewableAgent(agentId, userId)
    const tools = await agentsRepository.listTools(agentId)
    return tools.map((t) => toToolDto(t, access.permissions.canEdit))
  }

  public async replaceTools(agentId: string, userId: string, body: UpdateToolsBody) {
    const access = await loadViewableAgent(agentId, userId)
    requirePermission(access, 'canEdit')
    requireNotArchived(access)
    body.tools.forEach((t, i) => assertNoSecrets(t.config, `tools[${i}].config`))

    await agentsRepository.run(async (client) => {
      await agentsRepository.lock(client, agentId)
      await agentsRepository.replaceTools(client, agentId, body.tools)
      await agentsRepository.audit(client, {
        actorUserId: userId,
        teamId: access.agent.team_id,
        action: 'agent.tools_updated',
        agentId,
        metadata: { toolKeys: body.tools.map((t) => t.toolKey) },
      })
    })
    return this.getTools(agentId, userId)
  }

  /**
   * Publishing makes the agent available to its audience (the marketplace for
   * public agents). It does not deploy or execute anything. The agent status,
   * the released version and the publishing record change in one transaction.
   */
  public async publish(agentId: string, userId: string, body: { versionId?: string; notes?: string }) {
    const access = await loadViewableAgent(agentId, userId)
    requirePermission(access, 'canPublish')
    requireNotArchived(access)

    await agentsRepository.run(async (client) => {
      await agentsRepository.lock(client, agentId)
      const agent = await agentsRepository.findById(agentId, client)
      if (!agent) throw new AppError('Agent not found', 404, 'AGENT_NOT_FOUND')
      if (agent.status === 'archived') {
        throw new AppError('Archived agents cannot be published', 409, 'AGENT_ARCHIVED')
      }
      if (agent.status === 'published' && !body.versionId) {
        throw new AppError('Agent is already published', 409, 'AGENT_ALREADY_PUBLISHED')
      }

      const targetId =
        body.versionId ??
        agent.current_published_version_id ??
        (await agentsRepository.latestDraftVersionId(client, agentId))
      const target = targetId ? await agentsRepository.findVersion(agentId, targetId, client) : null
      if (body.versionId && !target) {
        throw new AppError('Version not found', 404, 'VERSION_NOT_FOUND')
      }
      if (target && target.status !== 'draft' && target.id !== agent.current_published_version_id) {
        throw new AppError(
          `Version ${target.version_number} is ${target.status} and cannot be published; use rollback to restore it`,
          409,
          'VERSION_NOT_PUBLISHABLE'
        )
      }

      const missing = publishRequirements(agent, target?.system_prompt, Boolean(target))
      if (missing.length > 0) {
        throw new AppError('The agent is not ready to publish', 400, 'PUBLISH_REQUIREMENTS_NOT_MET', {
          missing,
        })
      }

      if (target!.status === 'draft') {
        if (agent.current_published_version_id) {
          await agentsRepository.transitionVersion(client, agent.current_published_version_id, ['published'], 'archived')
        }
        await agentsRepository.transitionVersion(client, target!.id, ['draft'], 'published', userId)
      }
      await agentsRepository.setStatus(client, agentId, 'published', target!.id)
      await agentsRepository.insertPublishingRecord(client, {
        agentId,
        versionId: target!.id,
        actorUserId: userId,
        action: 'published',
        notes: body.notes,
      })
      await agentsRepository.audit(client, {
        actorUserId: userId,
        teamId: agent.team_id,
        action: 'agent.published',
        agentId,
        metadata: { versionId: target!.id, versionNumber: target!.version_number },
      })
    })
    return this.dto(agentId, userId)
  }

  public async unpublish(agentId: string, userId: string, notes?: string) {
    const access = await loadViewableAgent(agentId, userId)
    requirePermission(access, 'canPublish')

    await agentsRepository.run(async (client) => {
      await agentsRepository.lock(client, agentId)
      const agent = await agentsRepository.findById(agentId, client)
      if (!agent || agent.status !== 'published') {
        throw new AppError('Agent is not published', 409, 'AGENT_NOT_PUBLISHED')
      }
      await agentsRepository.setStatus(client, agentId, 'unpublished')
      await agentsRepository.insertPublishingRecord(client, {
        agentId,
        versionId: agent.current_published_version_id,
        actorUserId: userId,
        action: 'unpublished',
        notes,
      })
      await agentsRepository.audit(client, {
        actorUserId: userId,
        teamId: agent.team_id,
        action: 'agent.unpublished',
        agentId,
      })
    })
    return this.dto(agentId, userId)
  }

  public async publishingHistory(agentId: string, userId: string, page: number, limit: number) {
    const access = await loadViewableAgent(agentId, userId)
    requirePermission(access, 'canEdit')
    const { rows, total } = await agentsRepository.listPublishingRecords(agentId, page, limit)
    return {
      status: access.agent.status,
      currentVersionId: access.agent.current_published_version_id,
      items: rows.map(toPublishingRecordDto),
      meta: buildPaginationMeta({ page, limit, sortBy: 'createdAt', sortOrder: 'desc' }, total),
    }
  }
}

export const agentsService = new AgentsService()
