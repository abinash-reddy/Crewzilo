/**
 * Typed client for the Step 5 agent APIs: management (/agents), public
 * discovery (/marketplace) and favourites (/users/me/favorites).
 * One method per backend route; shapes mirror backend/src/modules/agents/agents.dto.ts.
 */
import {
  authorizedPaginatedRequest,
  authorizedRequest,
  toQuery,
  type Paginated,
} from '@/features/auth/api/authorizedRequest'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type AgentVisibility = 'private' | 'team' | 'public' | 'unlisted'
export type AgentStatus = 'draft' | 'published' | 'unpublished' | 'archived'
export type VersionStatus = 'draft' | 'published' | 'archived' | 'failed'
export type PricingTier = 'free' | 'c402' | 'custom'

export interface AgentCategory {
  id: string
  name: string
  slug: string
  description: string | null
}

export interface MarketplaceCategory extends AgentCategory {
  agentCount: number
}

export interface AgentPricing {
  tier: PricingTier
  priceAda: number | null
  freeTrial: boolean
  dailyLimit: number | null
}

/** Real figures only: ratingAvg is null until the agent has a review. */
export interface AgentStats {
  ratingAvg: number | null
  reviewCount: number
  favoriteCount: number
  executionCount: number
}

/** Working configuration edited in the creation studio. */
export interface AgentConfig {
  modelProvider?: string
  modelVariant?: string
  temperature?: number
  maxTokens?: number
  responseFormat?: string
  personality?: string
  systemInstructions?: string
  /** Facts the agent may rely on (sent to the model after its instructions). */
  knowledge?: string
  /** Example requests shown before a run. */
  starterPrompts?: string[]
  workflow?: { nodes: Record<string, unknown>[]; edges: Record<string, unknown>[] }
}

export interface AgentPermissions {
  canEdit: boolean
  canPublish: boolean
  canDelete: boolean
}

/** Management view (GET /agents, GET /agents/:id). */
export interface ManagedAgent {
  id: string
  name: string
  slug: string
  shortDescription: string
  fullDescription: string | null
  iconName: string | null
  tags: string[]
  visibility: AgentVisibility
  status: AgentStatus
  category: { id: string; name: string | null; slug: string | null } | null
  owner: { id: string; username: string; fullName: string }
  workspace: { id: string; name: string | null; teamId: string | null; teamName: string | null } | null
  currentVersion: { id: string; versionNumber: string | null; publishedAt: string | null } | null
  pricing: AgentPricing
  /** Example requests the author wrote. Absent on servers older than this field. */
  starterPrompts?: string[]
  stats: AgentStats
  /** Editors only; null for read-only viewers. */
  config: AgentConfig | null
  permissions: AgentPermissions
  createdAt: string
  updatedAt: string
}

/** Public listing (GET /marketplace/agents): no configuration, ever. */
export interface MarketplaceAgent {
  id: string
  name: string
  slug: string
  shortDescription: string
  fullDescription: string | null
  iconName: string | null
  tags: string[]
  category: { id: string; name: string | null; slug: string | null } | null
  developer: { username: string; fullName: string }
  currentVersion: { versionNumber: string; publishedAt: string | null } | null
  pricing: AgentPricing
  /** Example requests the author wrote. Absent on servers older than this field. */
  starterPrompts?: string[]
  stats: AgentStats
  createdAt: string
  updatedAt: string
}

export interface ChangelogEntry {
  category: 'Added' | 'Improved' | 'Fixed'
  text: string
}

export interface MarketplaceAgentDetail extends MarketplaceAgent {
  ratingDistribution: { stars: number; count: number }[]
  releases: {
    versionNumber: string
    title: string | null
    changelog: string | null
    changelogEntries: ChangelogEntry[]
    publishedAt: string
  }[]
  tools: { toolKey: string; toolName: string; description: string | null }[]
  isFavorite: boolean
}

export interface FavoriteAgent extends MarketplaceAgent {
  favoritedAt: string
}

export interface AgentTool {
  toolKey: string
  toolName: string
  description: string | null
  isEnabled: boolean
  config: Record<string, unknown> | null
  updatedAt: string
}

export interface AgentToolInput {
  toolKey: string
  toolName: string
  description?: string | null
  isEnabled: boolean
  config?: Record<string, unknown>
}

export interface AgentVersion {
  id: string
  agentId: string
  versionNumber: string
  status: VersionStatus
  isCurrent: boolean
  title: string | null
  changelog: string | null
  changelogEntries: ChangelogEntry[]
  sourceVersion: { id: string; versionNumber: string | null } | null
  createdBy: { id: string; username: string | null } | null
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  /** Editors only. */
  snapshot: {
    systemPrompt: string | null
    modelConfig: Record<string, unknown>
    workflowSnapshot: Record<string, unknown>
  } | null
}

export interface PublishingRecord {
  id: string
  action: 'published' | 'unpublished' | 'archived' | 'rolled_back'
  notes: string | null
  version: { id: string; versionNumber: string | null } | null
  actor: { id: string; username: string | null } | null
  createdAt: string
}

export interface AgentReview {
  id: string
  agentId: string
  rating: number
  title: string | null
  comment: string | null
  author: { username: string; fullName: string }
  isMine: boolean
  createdAt: string
  updatedAt: string
}

export interface RatingStats {
  ratingAvg: number | null
  reviewCount: number
}

export interface CreateAgentInput {
  name: string
  shortDescription: string
  fullDescription?: string | null
  categoryId?: string | null
  tags?: string[]
  iconName?: string | null
  visibility?: AgentVisibility
  workspaceId?: string | null
  config?: AgentConfig
  pricing?: { tier: PricingTier; priceAda?: number; freeTrial?: boolean; dailyLimit?: number }
}

export type UpdateAgentInput = Partial<Omit<CreateAgentInput, 'workspaceId'>>

export interface ListAgentsParams {
  page?: number
  limit?: number
  sortBy?: 'updatedAt' | 'createdAt' | 'name'
  sortOrder?: 'asc' | 'desc'
  search?: string
  status?: AgentStatus
  visibility?: AgentVisibility
  workspaceId?: string
  categoryId?: string
  scope?: 'all' | 'mine'
}

export interface MarketplaceParams {
  page?: number
  limit?: number
  search?: string
  /** Category slugs. */
  categories?: string[]
  tags?: string[]
  pricing?: 'free' | 'paid'
  minRating?: number
  sort?: 'popular' | 'rating' | 'newest' | 'name'
}

export interface CreateVersionInput {
  versionNumber?: string
  title?: string | null
  changelog?: string | null
  changelogEntries?: ChangelogEntry[]
  systemPrompt?: string | null
  modelConfig?: Record<string, unknown>
  workflowSnapshot?: Record<string, unknown>
}

export type UpdateVersionInput = Omit<CreateVersionInput, 'versionNumber'> & { status?: 'archived' }

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body ?? {}),
})

// ---------------------------------------------------------------------------
// Management (/agents) — signed-in, authorization per agent
// ---------------------------------------------------------------------------

export const agentsApi = {
  /** GET /agents/categories */
  listCategories() {
    return authorizedRequest<{ categories: AgentCategory[] }>('/agents/categories')
  },
  /** GET /agents — your agents plus team agents you can see. */
  list(params: ListAgentsParams = {}): Promise<Paginated<ManagedAgent>> {
    return authorizedPaginatedRequest<ManagedAgent>(`/agents${toQuery({ limit: 100, ...params })}`)
  },
  /** POST /agents */
  create(input: CreateAgentInput) {
    return authorizedRequest<{ agent: ManagedAgent }>('/agents', json('POST', input))
  },
  /** GET /agents/:agentId */
  get(agentId: string) {
    return authorizedRequest<{ agent: ManagedAgent }>(`/agents/${agentId}`)
  },
  /** PATCH /agents/:agentId */
  update(agentId: string, input: UpdateAgentInput) {
    return authorizedRequest<{ agent: ManagedAgent }>(`/agents/${agentId}`, json('PATCH', input))
  },
  /** DELETE /agents/:agentId */
  remove(agentId: string) {
    return authorizedRequest<{ deleted: true }>(`/agents/${agentId}`, { method: 'DELETE' })
  },
  /** POST /agents/:agentId/archive */
  archive(agentId: string, notes?: string) {
    return authorizedRequest<{ agent: ManagedAgent }>(`/agents/${agentId}/archive`, json('POST', notes ? { notes } : {}))
  },
  /** POST /agents/:agentId/duplicate */
  duplicate(agentId: string, input: { name?: string; workspaceId?: string | null } = {}) {
    return authorizedRequest<{ agent: ManagedAgent }>(`/agents/${agentId}/duplicate`, json('POST', input))
  },
  /** GET /agents/:agentId/tools */
  listTools(agentId: string) {
    return authorizedRequest<{ tools: AgentTool[] }>(`/agents/${agentId}/tools`)
  },
  /** PUT /agents/:agentId/tools — replaces the whole tool set. */
  replaceTools(agentId: string, tools: AgentToolInput[]) {
    return authorizedRequest<{ tools: AgentTool[] }>(`/agents/${agentId}/tools`, json('PUT', { tools }))
  },
  /** POST /agents/:agentId/publish — lists the agent; does not deploy or run it. */
  publish(agentId: string, input: { versionId?: string; notes?: string } = {}) {
    return authorizedRequest<{ agent: ManagedAgent }>(`/agents/${agentId}/publish`, json('POST', input))
  },
  /** POST /agents/:agentId/unpublish */
  unpublish(agentId: string, notes?: string) {
    return authorizedRequest<{ agent: ManagedAgent }>(`/agents/${agentId}/unpublish`, json('POST', notes ? { notes } : {}))
  },
  /** GET /agents/:agentId/publishing-history */
  async publishingHistory(agentId: string, params: { page?: number; limit?: number } = {}) {
    return authorizedRequest<{ status: AgentStatus; currentVersionId: string | null; records: PublishingRecord[] }>(
      `/agents/${agentId}/publishing-history${toQuery({ limit: 50, ...params })}`
    )
  },

  // Versions -------------------------------------------------------------

  /** GET /agents/:agentId/versions */
  listVersions(agentId: string, params: { page?: number; limit?: number } = {}): Promise<Paginated<AgentVersion>> {
    return authorizedPaginatedRequest<AgentVersion>(`/agents/${agentId}/versions${toQuery({ limit: 100, ...params })}`)
  },
  /** POST /agents/:agentId/versions — snapshots the working config unless given. */
  createVersion(agentId: string, input: CreateVersionInput = {}) {
    return authorizedRequest<{ version: AgentVersion }>(`/agents/${agentId}/versions`, json('POST', input))
  },
  /** GET /agents/:agentId/versions/:versionId */
  getVersion(agentId: string, versionId: string) {
    return authorizedRequest<{ version: AgentVersion }>(`/agents/${agentId}/versions/${versionId}`)
  },
  /** PATCH /agents/:agentId/versions/:versionId — drafts only, or { status: 'archived' }. */
  updateVersion(agentId: string, versionId: string, input: UpdateVersionInput) {
    return authorizedRequest<{ version: AgentVersion }>(`/agents/${agentId}/versions/${versionId}`, json('PATCH', input))
  },
  /** POST /agents/:agentId/versions/:versionId/publish */
  publishVersion(agentId: string, versionId: string, notes?: string) {
    return authorizedRequest<{ version: AgentVersion }>(
      `/agents/${agentId}/versions/${versionId}/publish`,
      json('POST', notes ? { notes } : {})
    )
  },
  /** POST /agents/:agentId/versions/:versionId/rollback — creates a new current version. */
  rollbackVersion(agentId: string, versionId: string, input: { versionNumber?: string; notes?: string } = {}) {
    return authorizedRequest<{ version: AgentVersion }>(
      `/agents/${agentId}/versions/${versionId}/rollback`,
      json('POST', input)
    )
  },

  // Reviews & favourites ---------------------------------------------------

  /** GET /agents/:agentId/reviews */
  listReviews(agentId: string, params: { page?: number; limit?: number; sort?: 'newest' | 'highest' | 'lowest' } = {}) {
    return authorizedPaginatedRequest<AgentReview>(`/agents/${agentId}/reviews${toQuery(params)}`)
  },
  /** POST /agents/:agentId/reviews */
  createReview(agentId: string, input: { rating: number; title?: string | null; comment?: string | null }) {
    return authorizedRequest<{ review: AgentReview; stats: RatingStats }>(`/agents/${agentId}/reviews`, json('POST', input))
  },
  /** PATCH /agents/:agentId/reviews/:reviewId (author only) */
  updateReview(agentId: string, reviewId: string, input: { rating?: number; title?: string | null; comment?: string | null }) {
    return authorizedRequest<{ review: AgentReview; stats: RatingStats }>(
      `/agents/${agentId}/reviews/${reviewId}`,
      json('PATCH', input)
    )
  },
  /** DELETE /agents/:agentId/reviews/:reviewId (author only) */
  deleteReview(agentId: string, reviewId: string) {
    return authorizedRequest<{ deleted: true; stats: RatingStats }>(`/agents/${agentId}/reviews/${reviewId}`, {
      method: 'DELETE',
    })
  },
  /** POST /agents/:agentId/favorite (idempotent) */
  addFavorite(agentId: string) {
    return authorizedRequest<{ favorited: true; created: boolean }>(`/agents/${agentId}/favorite`, json('POST'))
  },
  /** DELETE /agents/:agentId/favorite (idempotent) */
  removeFavorite(agentId: string) {
    return authorizedRequest<{ favorited: false; removed: boolean }>(`/agents/${agentId}/favorite`, { method: 'DELETE' })
  },
  /** GET /users/me/favorites */
  listMyFavorites(params: { page?: number; limit?: number } = {}): Promise<Paginated<FavoriteAgent>> {
    return authorizedPaginatedRequest<FavoriteAgent>(`/users/me/favorites${toQuery({ limit: 100, ...params })}`)
  },
}

// ---------------------------------------------------------------------------
// Public discovery (/marketplace) — works signed out
// ---------------------------------------------------------------------------

export const marketplaceApi = {
  /** GET /marketplace/agents */
  list(params: MarketplaceParams = {}): Promise<Paginated<MarketplaceAgent>> {
    const { categories, tags, ...rest } = params
    return authorizedPaginatedRequest<MarketplaceAgent>(
      `/marketplace/agents${toQuery({
        ...rest,
        category: categories?.length ? categories.join(',') : undefined,
        tags: tags?.length ? tags.join(',') : undefined,
      })}`
    )
  },
  /** GET /marketplace/categories (with live agent counts) */
  categories() {
    return authorizedRequest<{ categories: MarketplaceCategory[] }>('/marketplace/categories')
  },
  /** GET /marketplace/agents/:agentId */
  get(agentId: string) {
    return authorizedRequest<{ agent: MarketplaceAgentDetail }>(`/marketplace/agents/${agentId}`)
  },
  /** GET /marketplace/agents/:agentId/reviews */
  reviews(agentId: string, params: { page?: number; limit?: number; sort?: 'newest' | 'highest' | 'lowest' } = {}) {
    return authorizedPaginatedRequest<AgentReview>(`/marketplace/agents/${agentId}/reviews${toQuery(params)}`)
  },
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Real agents have UUIDs; demo listings use slugs such as "codegen-pro". */
export function isLiveAgentId(id: string | undefined | null): id is string {
  return typeof id === 'string' && UUID_RE.test(id)
}

/** "Missing: category, tags" from a PUBLISH_REQUIREMENTS_NOT_MET error. */
export function describeApiError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback
  const details = (err as { details?: unknown }).details as
    | { missing?: string[]; field?: string; fieldErrors?: Record<string, string[]> }
    | undefined
  if (details?.missing?.length) return `${err.message}. Missing: ${details.missing.join(', ')}`
  if (details?.field) return `${err.message} (field: ${details.field})`
  if (details?.fieldErrors) {
    const first = Object.entries(details.fieldErrors).find(([, v]) => v?.length)
    if (first) return `${err.message}: ${first[0]} — ${first[1][0]}`
  }
  return err.message || fallback
}
