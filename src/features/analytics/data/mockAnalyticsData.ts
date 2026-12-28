import { MOCK_MARKETPLACE_AGENTS } from '@/data/mockAgents'
import type {
  AgentPerformanceRow,
  AnalyticsDateRange,
  CostRevenuePoint,
  ModelUsageSummary,
  TrendSeriesPoint,
  UserGrowthTab,
} from '@/features/analytics/types/analyticsTypes'

function getAgent(id: string) {
  return (
    MOCK_MARKETPLACE_AGENTS.find((a) => a.id === id) ??
    MOCK_MARKETPLACE_AGENTS[0]
  )
}

export const AGENT_PERFORMANCE_DATA: AgentPerformanceRow[] = [
  {
    id: 'codegen-pro',
    name: 'CodeGen Pro',
    category: getAgent('codegen-pro').category,
    pricing: 'Pay per use (C402)',
    model: 'Gemini 2.5 Flash',
    executions: 48200,
    executionsLabel: '48.2K',
    sharePct: 40,
    successRatePct: 99.1,
    avgResponseSec: 2.4,
    costAda: 210,
    trendPct: 28,
    color: 'var(--primary)',
    iconName: getAgent('codegen-pro').iconName,
    iconGradient: getAgent('codegen-pro').iconGradient,
  },
  {
    id: 'research-ai',
    name: 'ResearchAI',
    category: getAgent('research-ai').category,
    pricing: 'Pay per use (C402)',
    model: 'Gemini 2.5 Flash',
    executions: 32400,
    executionsLabel: '32.4K',
    sharePct: 25,
    successRatePct: 98.4,
    avgResponseSec: 2.9,
    costAda: 130,
    trendPct: 19,
    color: 'var(--primary-bright)',
    iconName: getAgent('research-ai').iconName,
    iconGradient: getAgent('research-ai').iconGradient,
  },
  {
    id: 'marketsense',
    name: 'MarketSense',
    category: getAgent('marketsense').category,
    pricing: 'Free',
    model: 'Gemini 2.5 Pro',
    executions: 18700,
    executionsLabel: '18.7K',
    sharePct: 18,
    successRatePct: 98.0,
    avgResponseSec: 3.1,
    costAda: 92,
    trendPct: 14,
    color: '#13A06F',
    iconName: getAgent('marketsense').iconName,
    iconGradient: getAgent('marketsense').iconGradient,
  },
  {
    id: 'supportbot',
    name: 'SupportBot',
    category: getAgent('supportbot').category,
    pricing: 'Pay per use (C402)',
    model: 'GPT-4o (Demo)',
    executions: 12600,
    executionsLabel: '12.6K',
    sharePct: 10,
    successRatePct: 97.8,
    avgResponseSec: 2.6,
    costAda: 52,
    trendPct: 11,
    color: '#C4506F',
    iconName: getAgent('supportbot').iconName,
    iconGradient: getAgent('supportbot').iconGradient,
  },
  {
    id: 'data-analyst-ai',
    name: 'DataAnalystAI',
    category: getAgent('data-analyst-ai').category,
    pricing: 'Pay per use (C402)',
    model: 'Claude 3.7 Sonnet (Demo)',
    executions: 9400,
    executionsLabel: '9.4K',
    sharePct: 7,
    successRatePct: 97.6,
    avgResponseSec: 3.3,
    costAda: 36,
    trendPct: 9,
    color: '#A9B8FF',
    iconName: getAgent('data-analyst-ai').iconName,
    iconGradient: getAgent('data-analyst-ai').iconGradient,
  },
]

export const KPI_BY_RANGE: Record<
  AnalyticsDateRange,
  {
    totalExecutionsK: number
    execDeltaPct: number
    activeUsersK: number
    newUsersK: number
    usersDeltaPct: number
    successRatePct: number
    successDeltaPct: number
    totalCostAda: number
    costDeltaPct: number
    avgResponseSec: number
    responseImprovedPct: number
    successfulK: number
    failedK: number
    pendingK: number
  }
> = {
  '7D': {
    totalExecutionsK: 34.2,
    execDeltaPct: 14,
    activeUsersK: 7.4,
    newUsersK: 1.1,
    usersDeltaPct: 12,
    successRatePct: 98.5,
    successDeltaPct: 0.9,
    totalCostAda: 148,
    costDeltaPct: 14,
    avgResponseSec: 2.6,
    responseImprovedPct: 15,
    successfulK: 33.7,
    failedK: 0.4,
    pendingK: 0.1,
  },
  '30D': {
    totalExecutionsK: 128.4,
    execDeltaPct: 32,
    activeUsersK: 25.8,
    newUsersK: 3.9,
    usersDeltaPct: 18,
    successRatePct: 98.2,
    successDeltaPct: 1.6,
    totalCostAda: 520,
    costDeltaPct: 21,
    avgResponseSec: 2.8,
    responseImprovedPct: 18,
    successfulK: 126.1,
    failedK: 2.1,
    pendingK: 0.2,
  },
  '90D': {
    totalExecutionsK: 342.0,
    execDeltaPct: 41,
    activeUsersK: 48.2,
    newUsersK: 11.4,
    usersDeltaPct: 26,
    successRatePct: 98.1,
    successDeltaPct: 2.1,
    totalCostAda: 1420,
    costDeltaPct: 29,
    avgResponseSec: 2.9,
    responseImprovedPct: 22,
    successfulK: 335.5,
    failedK: 5.8,
    pendingK: 0.7,
  },
  '1Y': {
    totalExecutionsK: 1200.0,
    execDeltaPct: 68,
    activeUsersK: 112.5,
    newUsersK: 42.0,
    usersDeltaPct: 54,
    successRatePct: 97.9,
    successDeltaPct: 3.4,
    totalCostAda: 4890,
    costDeltaPct: 64,
    avgResponseSec: 3.0,
    responseImprovedPct: 27,
    successfulK: 1174.8,
    failedK: 21.6,
    pendingK: 3.6,
  },
  custom: {
    totalExecutionsK: 76.8,
    execDeltaPct: 22,
    activeUsersK: 16.2,
    newUsersK: 2.3,
    usersDeltaPct: 15,
    successRatePct: 98.4,
    successDeltaPct: 1.2,
    totalCostAda: 312,
    costDeltaPct: 17,
    avgResponseSec: 2.7,
    responseImprovedPct: 16,
    successfulK: 75.6,
    failedK: 1.1,
    pendingK: 0.1,
  },
}

export const EXECUTION_TRENDS_BY_RANGE: Record<
  AnalyticsDateRange,
  TrendSeriesPoint[]
> = {
  '7D': [
    { date: 'Mon', executions: 4200, users: 1100, cost: 16 },
    { date: 'Tue', executions: 4900, users: 1250, cost: 22 },
    { date: 'Wed', executions: 4600, users: 1190, cost: 19 },
    { date: 'Thu', executions: 5400, users: 1380, cost: 27 },
    { date: 'Fri', executions: 5100, users: 1310, cost: 21 },
    { date: 'Sat', executions: 4800, users: 1220, cost: 20 },
    { date: 'Sun', executions: 5200, users: 1290, cost: 23 },
  ],
  '30D': [
    { date: 'Mar 1', executions: 4800, users: 1420, cost: 95 },
    { date: 'Mar 3', executions: 6100, users: 1680, cost: 132 },
    { date: 'Mar 5', executions: 9200, users: 2150, cost: 185 },
    { date: 'Mar 7', executions: 11800, users: 2680, cost: 228 },
    { date: 'Mar 9', executions: 9400, users: 2420, cost: 280 },
    { date: 'Mar 11', executions: 10900, users: 2840, cost: 225 },
    { date: 'Mar 13', executions: 13400, users: 3190, cost: 268 },
    { date: 'Mar 15', executions: 11200, users: 2950, cost: 312 },
    { date: 'Mar 17', executions: 15200, users: 3620, cost: 285 },
    { date: 'Mar 19', executions: 17100, users: 4100, cost: 272 },
    { date: 'Mar 21', executions: 14900, users: 3880, cost: 368 },
    { date: 'Mar 23', executions: 16400, users: 4320, cost: 418 },
    { date: 'Mar 25', executions: 18900, users: 4780, cost: 364 },
    { date: 'Mar 27', executions: 18100, users: 4910, cost: 446 },
    { date: 'Mar 29', executions: 23400, users: 5420, cost: 520 },
  ],
  '90D': [
    { date: 'Jan W1', executions: 34000, users: 8200, cost: 140 },
    { date: 'Jan W3', executions: 42000, users: 10400, cost: 190 },
    { date: 'Feb W1', executions: 48000, users: 13100, cost: 235 },
    { date: 'Feb W3', executions: 56000, users: 16800, cost: 300 },
    { date: 'Mar W1', executions: 64000, users: 19400, cost: 370 },
    { date: 'Mar W3', executions: 74000, users: 22900, cost: 445 },
    { date: 'Mar W4', executions: 82000, users: 25800, cost: 520 },
  ],
  '1Y': [
    { date: 'Q2', executions: 165000, users: 28000, cost: 680 },
    { date: 'Q3', executions: 245000, users: 49000, cost: 1050 },
    { date: 'Q4', executions: 350000, users: 78000, cost: 1420 },
    { date: 'Q1', executions: 440000, users: 112500, cost: 1740 },
  ],
  custom: [
    { date: 'Mar 10', executions: 14200, users: 3400, cost: 42 },
    { date: 'Mar 14', executions: 18400, users: 3900, cost: 68 },
    { date: 'Mar 18', executions: 20600, users: 4250, cost: 94 },
    { date: 'Mar 22', executions: 23600, users: 4650, cost: 108 },
  ],
}

export const USER_GROWTH_DATA: Record<
  UserGrowthTab,
  { label: string; totalUsersK: number; newUsersK: number }[]
> = {
  Daily: [
    { label: 'Mon', totalUsersK: 21.4, newUsersK: 0.4 },
    { label: 'Tue', totalUsersK: 22.1, newUsersK: 0.5 },
    { label: 'Wed', totalUsersK: 22.9, newUsersK: 0.6 },
    { label: 'Thu', totalUsersK: 23.8, newUsersK: 0.7 },
    { label: 'Fri', totalUsersK: 24.5, newUsersK: 0.6 },
    { label: 'Sat', totalUsersK: 25.1, newUsersK: 0.5 },
    { label: 'Sun', totalUsersK: 25.8, newUsersK: 0.6 },
  ],
  Weekly: [
    { label: 'W1', totalUsersK: 12.4, newUsersK: 2.1 },
    { label: 'W2', totalUsersK: 16.8, newUsersK: 3.2 },
    { label: 'W3', totalUsersK: 20.7, newUsersK: 3.5 },
    { label: 'W4', totalUsersK: 25.8, newUsersK: 3.9 },
  ],
  Monthly: [
    { label: 'Dec', totalUsersK: 10.2, newUsersK: 1.9 },
    { label: 'Jan', totalUsersK: 15.6, newUsersK: 2.8 },
    { label: 'Feb', totalUsersK: 21.9, newUsersK: 3.4 },
    { label: 'Mar', totalUsersK: 25.8, newUsersK: 3.9 },
  ],
}

export const MODEL_USAGE_BREAKDOWN: ModelUsageSummary[] = [
  {
    model: 'Gemini 2.5 Flash',
    inputTokensM: 12.4,
    outputTokensM: 28.7,
    totalTokensM: 41.1,
    avgTokensPerRun: 320,
    sharePct: 68,
  },
  {
    model: 'Gemini 2.5 Pro',
    inputTokensM: 4.2,
    outputTokensM: 9.8,
    totalTokensM: 14.0,
    avgTokensPerRun: 410,
    sharePct: 16,
  },
  {
    model: 'GPT-4o (Demo)',
    inputTokensM: 2.6,
    outputTokensM: 5.9,
    totalTokensM: 8.5,
    avgTokensPerRun: 350,
    sharePct: 10,
  },
  {
    model: 'Claude 3.7 Sonnet (Demo)',
    inputTokensM: 1.5,
    outputTokensM: 3.4,
    totalTokensM: 4.9,
    avgTokensPerRun: 340,
    sharePct: 6,
  },
]

export const COST_REVENUE_SERIES: CostRevenuePoint[] = [
  { date: 'Mar 1', revenueAda: 110, infraCostAda: 42 },
  { date: 'Mar 5', revenueAda: 185, infraCostAda: 68 },
  { date: 'Mar 9', revenueAda: 270, infraCostAda: 95 },
  { date: 'Mar 13', revenueAda: 295, infraCostAda: 110 },
  { date: 'Mar 17', revenueAda: 345, infraCostAda: 132 },
  { date: 'Mar 21', revenueAda: 390, infraCostAda: 145 },
  { date: 'Mar 25', revenueAda: 455, infraCostAda: 168 },
  { date: 'Mar 29', revenueAda: 520, infraCostAda: 182 },
]

export const TOP_USAGE_LOCATIONS = [
  { country: 'India', percentage: 38, color: 'var(--primary)' },
  { country: 'United States', percentage: 24, color: 'var(--primary-bright)' },
  { country: 'United Kingdom', percentage: 12, color: '#7D93FF' },
  { country: 'Germany', percentage: 8, color: 'var(--primary-bright)' },
  { country: 'Others', percentage: 18, color: '#CBD5E1' },
]
