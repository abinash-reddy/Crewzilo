import type { AgentRevenueRecord } from '@/features/revenue/types/revenueTypes'

const PLATFORM_COMMISSION_RATE = 0.1
const SIMULATED_NETWORK_FEE_ADA = 0.17

export interface C402FeeBreakdown {
  totalUserSpendAda: number
  platformFeeAda: number
  developerEarningsAda: number
  platformSharePct: number
  developerSharePct: number
}

export function calculateC402Breakdown(totalAda: number): C402FeeBreakdown {
  const platformFeeAda = Number((totalAda * PLATFORM_COMMISSION_RATE).toFixed(2))
  const developerEarningsAda = Number((totalAda - platformFeeAda).toFixed(2))
  return {
    totalUserSpendAda: Number(totalAda.toFixed(2)),
    platformFeeAda,
    developerEarningsAda,
    platformSharePct: 10,
    developerSharePct: 90,
  }
}

export function calculateAverageRevenuePerAgent(
  totalAda: number,
  publishedAgentsCount: number
): string {
  if (publishedAgentsCount <= 0) return '0.00'
  return (totalAda / publishedAgentsCount).toFixed(2)
}

export function calculatePayoutSummary(requestedAda: number) {
  const safeAmount = Math.max(0, requestedAda)
  const networkFee = safeAmount > 0 ? SIMULATED_NETWORK_FEE_ADA : 0
  const netEstimated = Math.max(0, Number((safeAmount - networkFee).toFixed(2)))
  return {
    requestedAda: Number(safeAmount.toFixed(2)),
    networkFeeAda: networkFee,
    netEstimatedAda: netEstimated,
  }
}

export function buildRevenueCsv(records: AgentRevenueRecord[]): string {
  const header = ['Agent', 'Category', 'Executions', 'Users', 'Earnings (ADA)', 'Growth (%)']
  const rows = records.map((r) => [
    r.name,
    r.category,
    String(r.executions),
    String(r.users),
    r.earningsAda.toFixed(2),
    `+${r.growthPct}%`,
  ])
  return [header, ...rows].map((row) => row.join(',')).join('\n')
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
