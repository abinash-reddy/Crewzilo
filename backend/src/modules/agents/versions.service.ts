import type { PoolClient } from 'pg'
import { AppError } from '../../utils/apiResponse.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { loadViewableAgent, requireNotArchived, requirePermission, type AgentAccess } from './agents.access.js'
import { toVersionDto } from './agents.dto.js'
import { agentsRepository } from './agents.repository.js'
import { assertNoSecrets } from './agents.sanitize.js'
import type { VersionRow } from './agents.types.js'
import type { CreateVersionBody, UpdateVersionBody } from './agents.validator.js'

const MODEL_KEYS = ['modelProvider', 'modelVariant', 'temperature', 'maxTokens', 'responseFormat', 'personality', 'knowledge']

/** Next patch release after the highest existing semantic version. */
export function nextVersionNumber(existing: string[]): string {
  const parsed = existing
    .map((v) => v.replace(/^v/, '').split('.').map(Number))
    .filter((p) => p.length === 3 && p.every((n) => Number.isInteger(n) && n >= 0))
  if (parsed.length === 0) return '1.0.0'
  parsed.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])
  const [major, minor, patch] = parsed[parsed.length - 1]
  return `${major}.${minor}.${patch + 1}`
}

function duplicateVersion(versionNumber: string) {
  return new AppError(`Version ${versionNumber} already exists for this agent`, 409, 'VERSION_EXISTS', {
    versionNumber,
  })
}

/**
 * Version rules:
 *  - a version is a snapshot (system prompt, model settings, workflow + tools);
 *  - drafts are editable; published and archived versions are immutable;
 *  - publishing a version makes it the agent's current release and archives
 *    the previous one (history is never deleted or rewritten);
 *  - rollback never reactivates an old row: it creates a NEW published version
 *    whose snapshot is copied from the chosen release (source_version_id).
 * Non-editors only see released versions and never see snapshots.
 */
export class VersionsService {
  private assertSnapshotClean(body: {
    systemPrompt?: string | null
    modelConfig?: Record<string, unknown>
    workflowSnapshot?: Record<string, unknown>
  }) {
    if (body.systemPrompt) assertNoSecrets(body.systemPrompt, 'systemPrompt')
    if (body.modelConfig) assertNoSecrets(body.modelConfig, 'modelConfig')
    if (body.workflowSnapshot) assertNoSecrets(body.workflowSnapshot, 'workflowSnapshot')
  }

  private async loadVersion(access: AgentAccess, versionId: string, client?: PoolClient): Promise<VersionRow> {
    const version = await agentsRepository.findVersion(access.agent.id, versionId, client)
    const visible = version && (access.permissions.canEdit || version.published_at !== null)
    if (!visible) throw new AppError('Version not found', 404, 'VERSION_NOT_FOUND')
    return version
  }

  private async dto(access: AgentAccess, versionId: string) {
    const fresh = await agentsRepository.findById(access.agent.id)
    const version = await agentsRepository.findVersion(access.agent.id, versionId)
    return toVersionDto(version!, access.permissions.canEdit, fresh?.current_published_version_id ?? null)
  }

  public async list(agentId: string, userId: string, page: number, limit: number) {
    const access = await loadViewableAgent(agentId, userId)
    const { rows, total } = await agentsRepository.listVersions(
      agentId,
      page,
      limit,
      !access.permissions.canEdit
    )
    return {
      items: rows.map((r) =>
        toVersionDto(r, access.permissions.canEdit, access.agent.current_published_version_id)
      ),
      meta: buildPaginationMeta({ page, limit, sortBy: 'createdAt', sortOrder: 'desc' }, total),
    }
  }

  public async get(agentId: string, versionId: string, userId: string) {
    const access = await loadViewableAgent(agentId, userId)
    const version = await this.loadVersion(access, versionId)
    return toVersionDto(version, access.permissions.canEdit, access.agent.current_published_version_id)
  }

  /** Snapshots the agent's working configuration unless the body supplies one. */
  public async create(agentId: string, userId: string, body: CreateVersionBody) {
    const access = await loadViewableAgent(agentId, userId)
    requirePermission(access, 'canEdit')
    requireNotArchived(access)
    this.assertSnapshotClean(body)

    const cfg = (access.agent.model_config_ref ?? {}) as Record<string, unknown>
    const tools = await agentsRepository.listTools(agentId)
    const systemPrompt =
      body.systemPrompt !== undefined
        ? body.systemPrompt
        : typeof cfg.systemInstructions === 'string'
          ? cfg.systemInstructions
          : null
    const modelConfig =
      body.modelConfig ?? Object.fromEntries(MODEL_KEYS.filter((k) => k in cfg).map((k) => [k, cfg[k]]))
    const workflowSnapshot = body.workflowSnapshot ?? {
      workflow: cfg.workflow ?? null,
      tools: tools.map((t) => ({ toolKey: t.tool_key, toolName: t.tool_name, isEnabled: t.is_enabled })),
    }
    // The working config was validated on write, but re-check what we copy.
    this.assertSnapshotClean({ systemPrompt, modelConfig, workflowSnapshot })

    const versionId = await agentsRepository.run(async (client) => {
      await agentsRepository.lock(client, agentId)
      const versionNumber =
        body.versionNumber ?? nextVersionNumber(await agentsRepository.versionNumbers(agentId, client))
      const id = await agentsRepository.insertVersion(client, {
        agentId,
        versionNumber,
        status: 'draft',
        title: body.title ?? null,
        changelog: body.changelog ?? null,
        changelogEntries: body.changelogEntries ?? [],
        systemPrompt,
        modelConfig,
        workflowSnapshot,
        sourceVersionId: null,
        createdBy: userId,
      })
      if (!id) throw duplicateVersion(versionNumber)
      await agentsRepository.audit(client, {
        actorUserId: userId,
        teamId: access.agent.team_id,
        action: 'agent.version_created',
        agentId,
        metadata: { versionId: id, versionNumber },
      })
      return id
    })
    return this.dto(access, versionId)
  }

  public async update(agentId: string, versionId: string, userId: string, body: UpdateVersionBody) {
    const access = await loadViewableAgent(agentId, userId)
    requirePermission(access, 'canEdit')
    requireNotArchived(access)
    const { status, ...content } = body
    const hasContent = Object.values(content).some((v) => v !== undefined)
    this.assertSnapshotClean(content)

    await agentsRepository.run(async (client) => {
      await agentsRepository.lock(client, agentId)
      const version = await this.loadVersion(access, versionId, client)
      const agent = await agentsRepository.findById(agentId, client)

      if (hasContent) {
        if (version.status !== 'draft') {
          throw new AppError(
            `Version ${version.version_number} is ${version.status}; published history cannot be edited. Create a new version instead.`,
            409,
            'VERSION_IMMUTABLE'
          )
        }
        const ok = await agentsRepository.updateDraftVersion(client, versionId, content)
        if (!ok) throw new AppError('Version is no longer a draft', 409, 'VERSION_IMMUTABLE')
      }

      if (status === 'archived') {
        if (version.id === agent?.current_published_version_id) {
          throw new AppError(
            'The current release cannot be archived; publish or roll back to another version first',
            409,
            'VERSION_IS_CURRENT'
          )
        }
        if (version.status === 'published') requirePermission(access, 'canPublish')
        if (version.status !== 'archived') {
          await agentsRepository.transitionVersion(client, versionId, ['draft', 'published', 'failed'], 'archived')
        }
      }

      await agentsRepository.audit(client, {
        actorUserId: userId,
        teamId: access.agent.team_id,
        action: status === 'archived' ? 'agent.version_archived' : 'agent.version_updated',
        agentId,
        metadata: { versionId, versionNumber: version.version_number },
      })
    })
    return this.dto(access, versionId)
  }

  /** Makes a draft the current release. Agent status is not changed. */
  public async publish(agentId: string, versionId: string, userId: string, notes?: string) {
    const access = await loadViewableAgent(agentId, userId)
    requirePermission(access, 'canPublish')
    requireNotArchived(access)

    await agentsRepository.run(async (client) => {
      await agentsRepository.lock(client, agentId)
      const version = await this.loadVersion(access, versionId, client)
      const agent = await agentsRepository.findById(agentId, client)
      if (version.status === 'published') {
        throw new AppError('Version is already published', 409, 'VERSION_ALREADY_PUBLISHED')
      }
      if (version.status !== 'draft') {
        throw new AppError(
          `Version ${version.version_number} is ${version.status}; use rollback to restore an earlier release`,
          409,
          'VERSION_NOT_PUBLISHABLE'
        )
      }
      if (agent?.current_published_version_id) {
        await agentsRepository.transitionVersion(client, agent.current_published_version_id, ['published'], 'archived')
      }
      const ok = await agentsRepository.transitionVersion(client, versionId, ['draft'], 'published', userId)
      if (!ok) throw new AppError('Version is no longer a draft', 409, 'VERSION_NOT_PUBLISHABLE')
      await agentsRepository.setCurrentVersion(client, agentId, versionId)
      await agentsRepository.insertPublishingRecord(client, {
        agentId,
        versionId,
        actorUserId: userId,
        action: 'published',
        notes: notes ?? `Released version ${version.version_number}`,
      })
      await agentsRepository.audit(client, {
        actorUserId: userId,
        teamId: access.agent.team_id,
        action: 'agent.version_published',
        agentId,
        metadata: { versionId, versionNumber: version.version_number },
      })
    })
    return this.dto(access, versionId)
  }

  /**
   * Restores an earlier release by creating a new published version with a
   * copy of its snapshot. The old row and the replaced release stay in history.
   */
  public async rollback(
    agentId: string,
    versionId: string,
    userId: string,
    body: { versionNumber?: string; notes?: string }
  ) {
    const access = await loadViewableAgent(agentId, userId)
    requirePermission(access, 'canPublish')
    requireNotArchived(access)

    const newId = await agentsRepository.run(async (client) => {
      await agentsRepository.lock(client, agentId)
      const target = await this.loadVersion(access, versionId, client)
      const agent = await agentsRepository.findById(agentId, client)
      if (!target.published_at) {
        throw new AppError(
          'Only versions that were released can be rolled back to; publish this draft instead',
          400,
          'VERSION_NEVER_RELEASED'
        )
      }
      if (target.id === agent?.current_published_version_id) {
        throw new AppError('This version is already the current release', 409, 'VERSION_IS_CURRENT')
      }

      const versionNumber =
        body.versionNumber ?? nextVersionNumber(await agentsRepository.versionNumbers(agentId, client))
      const id = await agentsRepository.insertVersion(client, {
        agentId,
        versionNumber,
        status: 'published',
        title: `Rollback to v${target.version_number}`,
        changelog:
          `Restores the configuration of v${target.version_number}.` + (body.notes ? ` ${body.notes}` : ''),
        changelogEntries: [],
        systemPrompt: target.system_prompt,
        modelConfig: target.model_config ?? {},
        workflowSnapshot: target.workflow_snapshot ?? {},
        sourceVersionId: target.id,
        createdBy: userId,
        publishedBy: userId,
      })
      if (!id) throw duplicateVersion(versionNumber)

      if (agent?.current_published_version_id) {
        await agentsRepository.transitionVersion(client, agent.current_published_version_id, ['published'], 'archived')
      }
      await agentsRepository.setCurrentVersion(client, agentId, id)
      await agentsRepository.insertPublishingRecord(client, {
        agentId,
        versionId: id,
        actorUserId: userId,
        action: 'rolled_back',
        notes: `Rolled back to v${target.version_number} as v${versionNumber}` + (body.notes ? `: ${body.notes}` : ''),
      })
      await agentsRepository.audit(client, {
        actorUserId: userId,
        teamId: access.agent.team_id,
        action: 'agent.version_rolled_back',
        agentId,
        metadata: { fromVersionId: target.id, newVersionId: id, versionNumber },
      })
      return id
    })
    return this.dto(access, newId)
  }
}

export const versionsService = new VersionsService()
