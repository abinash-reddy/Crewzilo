import type { TeamRole } from '../teams/teams.repository.js'

/** Visibility as stored (0004 CHECK constraint). */
export type DbVisibility = 'public' | 'private' | 'workspace' | 'unlisted'
/** Visibility as exposed by the API: the team-scoped value is called "team". */
export type ApiVisibility = 'public' | 'private' | 'team' | 'unlisted'
export type AgentStatus = 'draft' | 'published' | 'unpublished' | 'archived'
export type VersionStatus = 'draft' | 'published' | 'archived' | 'failed'
export type PublishingAction = 'published' | 'unpublished' | 'archived' | 'rolled_back'

export function toApiVisibility(v: DbVisibility): ApiVisibility {
  return v === 'workspace' ? 'team' : v
}

export function toDbVisibility(v: ApiVisibility): DbVisibility {
  return v === 'team' ? 'workspace' : v
}

/** Agent row joined with the names the API returns alongside it. */
export interface AgentRow {
  id: string
  owner_id: string
  owner_username: string
  owner_full_name: string
  owner_account_status: string
  workspace_id: string | null
  workspace_name: string | null
  team_id: string | null
  team_name: string | null
  category_id: string | null
  category_name: string | null
  category_slug: string | null
  name: string
  slug: string
  short_description: string
  full_description: string | null
  icon_name: string | null
  tags: string[]
  visibility: DbVisibility
  status: AgentStatus
  model_config_ref: Record<string, unknown>
  pricing_config: Record<string, unknown>
  current_published_version_id: string | null
  current_version_number: string | null
  current_version_published_at: string | null
  rating_avg: string
  review_count: number
  execution_count: string
  favorite_count: number
  created_at: string
  updated_at: string
}

/** A managed-list row also carries the caller's effective workspace role. */
export interface ManagedAgentRow extends AgentRow {
  access_role: TeamRole | null
}

export interface VersionRow {
  id: string
  agent_id: string
  version_number: string
  status: VersionStatus
  title: string | null
  changelog: string | null
  changelog_entries: { category: string; text: string }[]
  system_prompt: string | null
  model_config: Record<string, unknown>
  workflow_snapshot: Record<string, unknown>
  source_version_id: string | null
  source_version_number: string | null
  created_by: string | null
  created_by_username: string | null
  published_by: string | null
  published_at: string | null
  created_at: string
  updated_at: string
}

export interface ToolRow {
  id: string
  tool_key: string
  tool_name: string
  description: string | null
  is_enabled: boolean
  config: Record<string, unknown>
  updated_at: string
}

export interface ReviewRow {
  id: string
  agent_id: string
  user_id: string
  author_username: string
  author_full_name: string
  rating: number
  title: string | null
  comment: string | null
  created_at: string
  updated_at: string
}

export interface PublishingRecordRow {
  id: string
  action: PublishingAction
  notes: string | null
  agent_version_id: string | null
  version_number: string | null
  actor_user_id: string | null
  actor_username: string | null
  created_at: string
}

export interface AgentPermissions {
  canView: boolean
  canEdit: boolean
  canPublish: boolean
  canDelete: boolean
}

export interface PublicPricing {
  tier: 'free' | 'c402' | 'custom'
  priceAda: number | null
  freeTrial: boolean
  dailyLimit: number | null
}
