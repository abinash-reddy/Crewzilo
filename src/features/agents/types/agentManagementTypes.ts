import type { MarketplaceAgent } from '@/data/mockAgents'

export type AgentLifecycleStatus =
  | 'Published'
  | 'Draft'
  | 'Unpublished'
  | 'Archived'

export type AgentManagementCategory =
  | 'Coding'
  | 'Research'
  | 'Business'
  | 'Productivity'
  | 'Analytics'
  | 'Marketing'
  | 'Education'
  | 'Finance'
  | 'Other'

export type AgentSortOption =
  | 'earnings'
  | 'executions'
  | 'name'
  | 'updated'
  | 'created'

export interface ManagedAgentRecord {
  id: string
  name: string
  description: string
  category: AgentManagementCategory
  version: string
  executions: number
  executionsLabel: string
  users: number
  usersLabel: string
  earningsAda: number
  successRatePct: number
  status: AgentLifecycleStatus
  createdAt: string
  createdOrder: number
  updatedAt: string
  updatedOrder: number
  model: string
  workflowSummary: string
  visibility: 'Public' | 'Unlisted' | 'Private' | 'Team'
  dailyLimit: number
  iconName: MarketplaceAgent['iconName']
  iconGradient: string
  /** 'live' records come from the API and are never written to localStorage. */
  source?: 'live' | 'demo'
  /** Server-computed rights of the signed-in user (live records only). */
  permissions?: { canEdit: boolean; canPublish: boolean; canDelete: boolean }
  ownerUsername?: string
  teamName?: string | null
  /** False when users / earnings / success-rate are not tracked yet (live records). */
  metricsAvailable?: boolean
  ratingAvg?: number | null
  reviewCount?: number
  favoriteCount?: number
}
