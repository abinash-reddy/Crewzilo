import { DEMO_BASE_TOTAL_EARNINGS_ADA } from '@/features/wallet/data/mockWalletData'
import type { WalletTransaction } from '@/features/wallet/types/walletTypes'

export interface WalletBalanceSummary {
  totalEarningsAda: number
  payoutsRequestedAda: number
  pendingSettlementAda: number
  availableBalanceAda: number
}

export function calculateWalletBalances(
  transactions: WalletTransaction[]
): WalletBalanceSummary {
  const totalEarningsAda = DEMO_BASE_TOTAL_EARNINGS_ADA

  // Only count user-created demo payouts/transfers after initial load, or compute consistently:
  const userDemoPayouts = transactions.filter((tx) =>
    tx.id.startsWith('TX-DEMO-')
  )

  const completedPayouts = userDemoPayouts
    .filter((tx) => tx.status === 'Completed')
    .reduce((sum, tx) => sum + tx.amountAda, 0)

  const reservedPendingPayouts = userDemoPayouts
    .filter((tx) => tx.status === 'Processing' || tx.status === 'Demo')
    .reduce((sum, tx) => sum + tx.amountAda, 0)

  const availableBalanceAda = Math.max(
    0,
    Number(
      (totalEarningsAda - completedPayouts - reservedPendingPayouts).toFixed(2)
    )
  )

  return {
    totalEarningsAda: Number(totalEarningsAda.toFixed(2)),
    payoutsRequestedAda: Number(
      (completedPayouts + reservedPendingPayouts).toFixed(2)
    ),
    pendingSettlementAda: Number(reservedPendingPayouts.toFixed(2)),
    availableBalanceAda,
  }
}

export function buildWalletTransactionsCsv(
  transactions: WalletTransaction[]
): string {
  const header = ['Transaction ID', 'Type', 'Agent / Description', 'Amount (ADA)', 'Status', 'Date & Time']
  const rows = transactions.map((tx) => [
    tx.id,
    tx.type,
    tx.agentName ? `${tx.agentName} - ${tx.description}` : tx.description,
    `${tx.isPositive ? '+' : '-'}${tx.amountAda.toFixed(2)}`,
    tx.status,
    tx.dateLabel,
  ])
  return [header, ...rows].map((r) => r.join(',')).join('\n')
}
