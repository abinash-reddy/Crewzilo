import { brand } from '@/config/brand'
import type {
  AgentPerformanceRow,
  CostRevenuePoint,
} from '@/features/analytics/types/analyticsTypes'

export function calculateStatusPercentages(
  successfulK: number,
  failedK: number,
  pendingK: number
) {
  const totalK = Number((successfulK + failedK + pendingK).toFixed(1))
  if (totalK <= 0) {
    return { totalK: 0, successPct: 0, failedPct: 0, pendingPct: 0 }
  }
  const successPct = Number(((successfulK / totalK) * 100).toFixed(1))
  const failedPct = Number(((failedK / totalK) * 100).toFixed(1))
  const pendingPct = Number((100 - successPct - failedPct).toFixed(1))
  return { totalK, successPct, failedPct, pendingPct }
}

export function calculateCostRevenueTotals(series: CostRevenuePoint[]) {
  const latest = series[series.length - 1] ?? {
    revenueAda: 0,
    infraCostAda: 0,
  }
  const totalRevenueAda = latest.revenueAda
  const totalInfraCostAda = latest.infraCostAda
  const netRevenueAda = Number((totalRevenueAda - totalInfraCostAda).toFixed(2))
  const marginPct =
    totalRevenueAda > 0
      ? Math.round((netRevenueAda / totalRevenueAda) * 100)
      : 0

  return {
    totalRevenueAda,
    totalInfraCostAda,
    netRevenueAda,
    marginPct,
  }
}

export function buildAnalyticsCsvReport(params: {
  dateRange: string
  totalExecutionsK: number
  activeUsersK: number
  successRatePct: number
  totalCostAda: number
  avgResponseSec: number
  agents: AgentPerformanceRow[]
  includeSections: {
    summary: boolean
    agents: boolean
    modelUsage: boolean
    costRevenue: boolean
  }
}): string {
  const lines: string[] = []
  lines.push(`${brand.name} Analytics & Performance Demo Report (${params.dateRange})`)
  lines.push('Note: Illustrative demonstration data only.')
  lines.push('')

  if (params.includeSections.summary) {
    lines.push('SUMMARY METRICS')
    lines.push('Metric,Value')
    lines.push(`Total Executions,${params.totalExecutionsK}K`)
    lines.push(`Active Users,${params.activeUsersK}K`)
    lines.push(`Success Rate,${params.successRatePct}%`)
    lines.push(`Total Cost (C402),${params.totalCostAda} ADA`)
    lines.push(`Average Response Time,${params.avgResponseSec}s`)
    lines.push('')
  }

  if (params.includeSections.agents) {
    lines.push('AGENT PERFORMANCE')
    lines.push('Agent,Category,Executions,Success Rate,Avg Time,Cost (ADA),Trend')
    for (const a of params.agents) {
      lines.push(
        `${a.name},${a.category},${a.executionsLabel},${a.successRatePct}%,${a.avgResponseSec}s,${a.costAda} ADA,+${a.trendPct}%`
      )
    }
    lines.push('')
  }

  if (params.includeSections.modelUsage) {
    lines.push('MODEL & TOKEN USAGE (DEMO)')
    lines.push('Model,Input Tokens,Output Tokens,Total Tokens,Avg/Run')
    lines.push('Gemini 2.5 Flash,12.4M,28.7M,41.1M,320')
    lines.push('')
  }

  if (params.includeSections.costRevenue) {
    lines.push('COST & REVENUE ANALYSIS (DEMO)')
    lines.push('Total C402 Revenue,520 ADA')
    lines.push('Simulated Infrastructure Cost,182 ADA')
    lines.push('Net Revenue,338 ADA')
  }

  return lines.join('\n')
}
