import { redactSecrets } from './agents.sanitize.js'
import {
  toApiVisibility,
  type AgentPermissions,
  type AgentRow,
  type PublicPricing,
  type PublishingRecordRow,
  type ReviewRow,
  type ToolRow,
  type VersionRow,
} from './agents.types.js'

/**
 * Response shapes. Two audiences:
 *  - management (editors): everything, including the working configuration
 *    and version snapshots, always passed through redactSecrets;
 *  - viewers / marketplace: listing information only. System prompts, model
 *    settings, workflow graphs and tool configuration are never included.
 */

export function toPricing(raw: Record<string, unknown> | null | undefined): PublicPricing {
  const r = raw ?? {}
  const legacy = typeof r.model === 'string' ? r.model : typeof r.pricingModel === 'string' ? r.pricingModel : undefined
  const tier =
    r.tier === 'c402' || r.tier === 'custom' || r.tier === 'free'
      ? r.tier
      : legacy === 'pay_per_use_c402'
        ? 'c402'
        : 'free'
  const priceAda = typeof r.priceAda === 'number' && tier !== 'free' ? r.priceAda : null
  return {
    tier,
    priceAda,
    freeTrial: r.freeTrial === true,
    dailyLimit: typeof r.dailyLimit === 'number' ? r.dailyLimit : null,
  }
}

/** Real figures only; ratingAvg is null until someone has reviewed the agent. */
function stats(row: AgentRow) {
  return {
    ratingAvg: row.review_count > 0 ? Number(row.rating_avg) : null,
    reviewCount: row.review_count,
    favoriteCount: row.favorite_count,
    executionCount: Number(row.execution_count),
  }
}

function category(row: AgentRow) {
  return row.category_id
    ? { id: row.category_id, name: row.category_name, slug: row.category_slug }
    : null
}

function currentVersion(row: AgentRow) {
  return row.current_published_version_id
    ? {
        id: row.current_published_version_id,
        versionNumber: row.current_version_number,
        publishedAt: row.current_version_published_at,
      }
    : null
}

/** Example requests the author wrote for this agent. Public: they are shown before a run. */
function starterPrompts(row: AgentRow): string[] {
  const raw = (row.model_config_ref as { starterPrompts?: unknown } | null)?.starterPrompts
  if (!Array.isArray(raw)) return []
  return raw
    .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
    .slice(0, 4)
    .map((p) => String(redactSecrets(p.trim().slice(0, 500))))
}

/** Shape for the owner / team management views. */
export function toAgentDto(row: AgentRow, permissions: AgentPermissions) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    shortDescription: row.short_description,
    fullDescription: row.full_description,
    iconName: row.icon_name,
    tags: row.tags,
    visibility: toApiVisibility(row.visibility),
    status: row.status,
    category: category(row),
    owner: { id: row.owner_id, username: row.owner_username, fullName: row.owner_full_name },
    workspace: row.workspace_id
      ? {
          id: row.workspace_id,
          name: row.workspace_name,
          teamId: row.team_id,
          teamName: row.team_name,
        }
      : null,
    currentVersion: currentVersion(row),
    pricing: toPricing(row.pricing_config),
    starterPrompts: starterPrompts(row),
    stats: stats(row),
    // Working configuration (model, prompt, workflow graph): editors only.
    config: permissions.canEdit ? redactSecrets(row.model_config_ref ?? {}) : null,
    permissions: {
      canEdit: permissions.canEdit,
      canPublish: permissions.canPublish,
      canDelete: permissions.canDelete,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** Public listing shape: no ids of internal resources, no configuration. */
export function toMarketplaceAgentDto(row: AgentRow) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    shortDescription: row.short_description,
    fullDescription: row.full_description,
    iconName: row.icon_name,
    tags: row.tags,
    category: category(row),
    developer: { username: row.owner_username, fullName: row.owner_full_name },
    currentVersion: row.current_version_number
      ? { versionNumber: row.current_version_number, publishedAt: row.current_version_published_at }
      : null,
    pricing: toPricing(row.pricing_config),
    starterPrompts: starterPrompts(row),
    stats: stats(row),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function toVersionDto(row: VersionRow, includeSnapshot: boolean, currentVersionId: string | null) {
  return {
    id: row.id,
    agentId: row.agent_id,
    versionNumber: row.version_number,
    status: row.status,
    isCurrent: row.id === currentVersionId,
    title: row.title,
    changelog: row.changelog,
    changelogEntries: row.changelog_entries ?? [],
    sourceVersion: row.source_version_id
      ? { id: row.source_version_id, versionNumber: row.source_version_number }
      : null,
    createdBy: row.created_by ? { id: row.created_by, username: row.created_by_username } : null,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    // Configuration snapshot: editors only, credentials redacted.
    snapshot: includeSnapshot
      ? {
          systemPrompt: redactSecrets(row.system_prompt),
          modelConfig: redactSecrets(row.model_config ?? {}),
          workflowSnapshot: redactSecrets(row.workflow_snapshot ?? {}),
        }
      : null,
  }
}

export function toToolDto(row: ToolRow, includeConfig: boolean) {
  return {
    toolKey: row.tool_key,
    toolName: row.tool_name,
    description: row.description,
    isEnabled: row.is_enabled,
    config: includeConfig ? redactSecrets(row.config ?? {}) : null,
    updatedAt: row.updated_at,
  }
}

export function toReviewDto(row: ReviewRow, viewerId: string | null) {
  return {
    id: row.id,
    agentId: row.agent_id,
    rating: row.rating,
    title: row.title,
    comment: row.comment,
    author: { username: row.author_username, fullName: row.author_full_name },
    isMine: viewerId !== null && row.user_id === viewerId,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function toPublishingRecordDto(row: PublishingRecordRow) {
  return {
    id: row.id,
    action: row.action,
    notes: row.notes,
    version: row.agent_version_id ? { id: row.agent_version_id, versionNumber: row.version_number } : null,
    actor: row.actor_user_id ? { id: row.actor_user_id, username: row.actor_username } : null,
    createdAt: row.created_at,
  }
}
