export type WalletDateRange = '7D' | '30D' | '90D' | '1Y'
export type PayoutThresholdOption = 50 | 100 | 250 | 500
export type PayoutFrequencyOption = 'Daily' | 'Weekly' | 'Monthly'

export type WalletTransactionType = 'Earning' | 'Payout' | 'Transfer'
export type WalletTransactionStatus = 'Completed' | 'Processing' | 'Demo'

export interface WalletTransaction {
  id: string
  type: WalletTransactionType
  agentName?: string
  description: string
  amountAda: number
  isPositive: boolean
  status: WalletTransactionStatus
  dateLabel: string
  dateGroup: '7D' | '30D' | '90D'
  note: string
}

export interface PayoutSettingsState {
  thresholdAda: PayoutThresholdOption
  autoPayoutEnabled: boolean
  frequency: PayoutFrequencyOption
  minPayoutAda: number
}

export interface EarningsPayoutPoint {
  label: string
  earningsAda: number
  payoutsAda: number
}
