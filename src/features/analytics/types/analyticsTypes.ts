import type { MarketplaceAgent } from '@/data/mockAgents'

export type AnalyticsDateRange = '7D' | '30D' | '90D' | '1Y' | 'custom'
export type TrendMetricTab = 'executions' | 'users' | 'cost'
export type UserGrowthTab = 'Daily' | 'Weekly' | 'Monthly'

export interface AnalyticsFilterState {
  dateRange: AnalyticsDateRange
  agentId: string
  model: string
  status: 'All' | 'Successful' | 'Failed' | 'Pending'
  category: string
  pricing: 'All' | 'Free' | 'Pay per use (C402)'
}

export interface AgentPerformanceRow {
  id: string
  name: string
  category: MarketplaceAgent['category']
  pricing: 'Free' | 'Pay per use (C402)'
  model: string
  executions: number
  executionsLabel: string
  sharePct: number
  successRatePct: number
  avgResponseSec: number
  costAda: number
  trendPct: number
  color: string
  iconName: MarketplaceAgent['iconName']
  iconGradient: string
}

export interface TrendSeriesPoint {
  date: string
  executions: number
  users: number
  cost: number
}

export interface CostRevenuePoint {
  date: string
  revenueAda: number
  infraCostAda: number
}

export interface ModelUsageSummary {
  model: string
  inputTokensM: number
  outputTokensM: number
  totalTokensM: number
  avgTokensPerRun: number
  sharePct: number
}
