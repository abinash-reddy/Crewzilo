import type { MarketplaceAgent } from '@/data/mockAgents'

export type RevenueDateRange = '7D' | '30D' | '90D' | '1Y' | 'custom'
export type ChartGranularity = 'Daily' | 'Weekly' | 'Monthly'

export interface RevenueTrendPoint {
  label: string
  ada: number
}

export interface AgentRevenueRecord {
  id: string
  name: string
  category: MarketplaceAgent['category']
  executions: number
  executionsLabel: string
  users: number
  usersLabel: string
  earningsAda: number
  growthPct: number
  sharePct: number
  color: string
  iconName: MarketplaceAgent['iconName']
  iconGradient: string
}

export interface RecentEarningTransaction {
  id: string
  agentId: string
  agentName: string
  amountAda: number
  type: 'C402 Execution' | 'Simulated Payout'
  timestamp: string
  status: 'Completed' | 'Preview'
}
