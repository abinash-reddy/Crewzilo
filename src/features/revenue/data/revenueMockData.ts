import { MOCK_MARKETPLACE_AGENTS } from '@/data/mockAgents'
import type {
  AgentRevenueRecord,
  RecentEarningTransaction,
  RevenueDateRange,
  RevenueTrendPoint,
} from '@/features/revenue/types/revenueTypes'

function getMarketplaceAgent(id: string) {
  return (
    MOCK_MARKETPLACE_AGENTS.find((a) => a.id === id) ??
    MOCK_MARKETPLACE_AGENTS[0]
  )
}

export const AGENT_REVENUE_RECORDS: AgentRevenueRecord[] = [
  {
    id: 'codegen-pro',
    name: 'CodeGen Pro',
    category: getMarketplaceAgent('codegen-pro').category,
    executions: 48200,
    executionsLabel: '48.2K',
    users: 8500,
    usersLabel: '8.5K',
    earningsAda: 210,
    growthPct: 28,
    sharePct: 40,
    color: 'var(--primary)',
    iconName: getMarketplaceAgent('codegen-pro').iconName,
    iconGradient: getMarketplaceAgent('codegen-pro').iconGradient,
  },
  {
    id: 'research-ai',
    name: 'ResearchAI',
    category: getMarketplaceAgent('research-ai').category,
    executions: 32400,
    executionsLabel: '32.4K',
    users: 5900,
    usersLabel: '5.9K',
    earningsAda: 130,
    growthPct: 19,
    sharePct: 25,
    color: 'var(--primary-bright)',
    iconName: getMarketplaceAgent('research-ai').iconName,
    iconGradient: getMarketplaceAgent('research-ai').iconGradient,
  },
  {
    id: 'marketsense',
    name: 'MarketSense',
    category: getMarketplaceAgent('marketsense').category,
    executions: 18700,
    executionsLabel: '18.7K',
    users: 4100,
    usersLabel: '4.1K',
    earningsAda: 92,
    growthPct: 14,
    sharePct: 18,
    color: '#13A06F',
    iconName: getMarketplaceAgent('marketsense').iconName,
    iconGradient: getMarketplaceAgent('marketsense').iconGradient,
  },
  {
    id: 'supportbot',
    name: 'SupportBot',
    category: getMarketplaceAgent('supportbot').category,
    executions: 12600,
    executionsLabel: '12.6K',
    users: 3200,
    usersLabel: '3.2K',
    earningsAda: 52,
    growthPct: 11,
    sharePct: 10,
    color: '#C4506F',
    iconName: getMarketplaceAgent('supportbot').iconName,
    iconGradient: getMarketplaceAgent('supportbot').iconGradient,
  },
  {
    id: 'data-analyst-ai',
    name: 'DataAnalystAI',
    category: getMarketplaceAgent('data-analyst-ai').category,
    executions: 9400,
    executionsLabel: '9.4K',
    users: 2100,
    usersLabel: '2.1K',
    earningsAda: 36,
    growthPct: 9,
    sharePct: 7,
    color: '#A9B8FF',
    iconName: getMarketplaceAgent('data-analyst-ai').iconName,
    iconGradient: getMarketplaceAgent('data-analyst-ai').iconGradient,
  },
]

export const REVENUE_TREND_SERIES: Record<
  RevenueDateRange,
  {
    totalAda: number
    deltaLabel: string
    executionsLabel: string
    usersLabel: string
    points: RevenueTrendPoint[]
  }
> = {
  '7D': {
    totalAda: 148,
    deltaLabel: '+14% vs prior 7 days (Demo)',
    executionsLabel: '34.2K',
    usersLabel: '7.4K',
    points: [
      { label: 'Mon', ada: 16 },
      { label: 'Tue', ada: 22 },
      { label: 'Wed', ada: 19 },
      { label: 'Thu', ada: 27 },
      { label: 'Fri', ada: 21 },
      { label: 'Sat', ada: 20 },
      { label: 'Sun', ada: 23 },
    ],
  },
  '30D': {
    totalAda: 520,
    deltaLabel: '+21% from last month (Demo)',
    executionsLabel: '128.4K',
    usersLabel: '25.8K',
    points: [
      { label: 'Mar 1', ada: 95 },
      { label: 'Mar 3', ada: 132 },
      { label: 'Mar 5', ada: 185 },
      { label: 'Mar 7', ada: 228 },
      { label: 'Mar 9', ada: 280 },
      { label: 'Mar 11', ada: 225 },
      { label: 'Mar 13', ada: 268 },
      { label: 'Mar 15', ada: 312 },
      { label: 'Mar 17', ada: 285 },
      { label: 'Mar 19', ada: 272 },
      { label: 'Mar 21', ada: 368 },
      { label: 'Mar 23', ada: 418 },
      { label: 'Mar 25', ada: 364 },
      { label: 'Mar 27', ada: 446 },
      { label: 'Mar 29', ada: 520 },
    ],
  },
  '90D': {
    totalAda: 1420,
    deltaLabel: '+29% vs prior quarter (Demo)',
    executionsLabel: '342.0K',
    usersLabel: '48.2K',
    points: [
      { label: 'Jan W1', ada: 140 },
      { label: 'Jan W3', ada: 190 },
      { label: 'Feb W1', ada: 235 },
      { label: 'Feb W3', ada: 300 },
      { label: 'Mar W1', ada: 370 },
      { label: 'Mar W3', ada: 445 },
      { label: 'Mar W4', ada: 520 },
    ],
  },
  '1Y': {
    totalAda: 4890,
    deltaLabel: '+64% year-over-year (Demo)',
    executionsLabel: '1.2M',
    usersLabel: '112.5K',
    points: [
      { label: 'Q2', ada: 680 },
      { label: 'Q3', ada: 1050 },
      { label: 'Q4', ada: 1420 },
      { label: 'Q1', ada: 1740 },
    ],
  },
  custom: {
    totalAda: 312,
    deltaLabel: 'Custom range preview (Demo)',
    executionsLabel: '76.8K',
    usersLabel: '16.2K',
    points: [
      { label: 'Mar 10', ada: 42 },
      { label: 'Mar 14', ada: 68 },
      { label: 'Mar 18', ada: 94 },
      { label: 'Mar 22', ada: 108 },
    ],
  },
}

export const RECENT_EARNINGS_TRANSACTIONS: RecentEarningTransaction[] = [
  {
    id: 'tx-demo-01',
    agentId: 'codegen-pro',
    agentName: 'CodeGen Pro',
    amountAda: 12,
    type: 'C402 Execution',
    timestamp: 'Today, 10:24 AM',
    status: 'Completed',
  },
  {
    id: 'tx-demo-02',
    agentId: 'research-ai',
    agentName: 'ResearchAI',
    amountAda: 8,
    type: 'C402 Execution',
    timestamp: 'Today, 09:16 AM',
    status: 'Completed',
  },
  {
    id: 'tx-demo-03',
    agentId: 'marketsense',
    agentName: 'MarketSense',
    amountAda: 6,
    type: 'C402 Execution',
    timestamp: 'Yesterday, 11:40 PM',
    status: 'Completed',
  },
  {
    id: 'tx-demo-04',
    agentId: 'supportbot',
    agentName: 'SupportBot',
    amountAda: 4,
    type: 'C402 Execution',
    timestamp: 'Yesterday, 06:22 PM',
    status: 'Completed',
  },
  {
    id: 'tx-demo-05',
    agentId: 'data-analyst-ai',
    agentName: 'DataAnalystAI',
    amountAda: 5,
    type: 'C402 Execution',
    timestamp: '2 days ago',
    status: 'Completed',
  },
]
