import type { AgentStatus, AgentVisibility, ManagedAgent } from '@/features/agents/api/agentsApi'
import { toCardIcon } from '@/features/agents/adapters/marketplaceAdapters'
import type {
  AgentLifecycleStatus,
  AgentManagementCategory,
  ManagedAgentRecord,
} from '@/features/agents/types/agentManagementTypes'

export const STATUS_TO_UI: Record<AgentStatus, AgentLifecycleStatus> = {
  draft: 'Draft',
  published: 'Published',
  unpublished: 'Unpublished',
  archived: 'Archived',
}

export const VISIBILITY_TO_UI: Record<AgentVisibility, ManagedAgentRecord['visibility']> = {
  public: 'Public',
  unlisted: 'Unlisted',
  private: 'Private',
  team: 'Team',
}

export const VISIBILITY_FROM_UI: Record<ManagedAgentRecord['visibility'], AgentVisibility> = {
  Public: 'public',
  Unlisted: 'unlisted',
  Private: 'private',
  Team: 'team',
}

const KNOWN_CATEGORIES: AgentManagementCategory[] = [
  'Coding',
  'Research',
  'Business',
  'Productivity',
  'Analytics',
  'Marketing',
  'Education',
  'Finance',
]

const GRADIENTS: Record<string, string> = {
  coding: 'from-forge to-forge-bright',
  research: 'from-forge-bright to-[#1F93B0]',
  business: 'from-forge-bright to-[#1F93B0]',
  finance: 'from-[#F59E0B] to-[#EF6C4D]',
  marketing: 'from-[#C4506F] to-forge',
  productivity: 'from-forge-bright to-forge',
  education: 'from-[#10B981] to-forge-bright',
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })

/**
 * API agent → My Agents row. Real figures only: executions are the recorded
 * count (0 until execution exists); users, earnings and success rate are not
 * tracked yet and are flagged with metricsAvailable: false.
 */
export function toManagedRecord(agent: ManagedAgent): ManagedAgentRecord {
  const categoryName = agent.category?.name ?? ''
  const category = (KNOWN_CATEGORIES as string[]).includes(categoryName)
    ? (categoryName as AgentManagementCategory)
    : 'Other'
  const nodes = agent.config?.workflow?.nodes?.length ?? 0
  const created = Date.parse(agent.createdAt)
  const updated = Date.parse(agent.updatedAt)
  return {
    id: agent.id,
    name: agent.name,
    description: agent.shortDescription,
    category,
    version: agent.currentVersion?.versionNumber ? `v${agent.currentVersion.versionNumber}` : 'Unreleased',
    executions: agent.stats.executionCount,
    executionsLabel: agent.stats.executionCount.toLocaleString(),
    users: 0,
    usersLabel: '—',
    earningsAda: 0,
    successRatePct: 0,
    status: STATUS_TO_UI[agent.status],
    createdAt: fmtDate(agent.createdAt),
    // Lower order sorts first in the page, so newest = most negative.
    createdOrder: -created,
    updatedAt: fmtDate(agent.updatedAt),
    updatedOrder: -updated,
    model:
      [agent.config?.modelProvider, agent.config?.modelVariant].filter(Boolean).join(' · ') ||
      (agent.config ? 'Not configured' : 'Hidden (read-only access)'),
    workflowSummary: nodes ? `${nodes} workflow node${nodes === 1 ? '' : 's'}` : 'No workflow yet',
    visibility: VISIBILITY_TO_UI[agent.visibility],
    dailyLimit: agent.pricing.dailyLimit ?? 0,
    iconName: toCardIcon(agent.iconName, agent.category?.slug),
    iconGradient: GRADIENTS[agent.category?.slug ?? ''] ?? 'from-forge to-forge-deep',
    source: 'live',
    permissions: agent.permissions,
    ownerUsername: agent.owner.username,
    teamName: agent.workspace?.teamName ?? null,
    metricsAvailable: false,
    ratingAvg: agent.stats.ratingAvg,
    reviewCount: agent.stats.reviewCount,
    favoriteCount: agent.stats.favoriteCount,
  }
}
