import type {
  EarningsPayoutPoint,
  PayoutSettingsState,
  WalletDateRange,
  WalletTransaction,
} from '@/features/wallet/types/walletTypes'

export const DEMO_WALLET_ADDRESS = 'addr1q9x7demo8placeholder4k2f9d'
export const DEMO_WALLET_TRUNCATED = 'addr1q9...8k2f9d'
export const DEMO_BASE_TOTAL_EARNINGS_ADA = 520

export const DEFAULT_PAYOUT_SETTINGS: PayoutSettingsState = {
  thresholdAda: 100,
  autoPayoutEnabled: true,
  frequency: 'Weekly',
  minPayoutAda: 50,
}

export const INITIAL_WALLET_TRANSACTIONS: WalletTransaction[] = [
  {
    id: 'TX-1087',
    type: 'Earning',
    agentName: 'CodeGen Pro',
    description: 'Executions (2,140)',
    amountAda: 12,
    isPositive: true,
    status: 'Completed',
    dateLabel: 'Mar 29, 10:24 AM',
    dateGroup: '7D',
    note: 'Simulated C402 execution batch for CodeGen Pro (Demo record).',
  },
  {
    id: 'TX-1086',
    type: 'Earning',
    agentName: 'ResearchAI',
    description: 'Executions (1,320)',
    amountAda: 8,
    isPositive: true,
    status: 'Completed',
    dateLabel: 'Mar 29, 09:16 AM',
    dateGroup: '7D',
    note: 'Simulated C402 execution batch for ResearchAI (Demo record).',
  },
  {
    id: 'TX-1085',
    type: 'Earning',
    agentName: 'MarketSense',
    description: 'Executions (980)',
    amountAda: 6,
    isPositive: true,
    status: 'Completed',
    dateLabel: 'Mar 28, 11:40 PM',
    dateGroup: '7D',
    note: 'Simulated C402 execution batch for MarketSense (Demo record).',
  },
  {
    id: 'TX-1084',
    type: 'Earning',
    agentName: 'SupportBot',
    description: 'Executions (640)',
    amountAda: 4,
    isPositive: true,
    status: 'Completed',
    dateLabel: 'Mar 28, 06:22 PM',
    dateGroup: '7D',
    note: 'Simulated C402 execution batch for SupportBot (Demo record).',
  },
  {
    id: 'TX-1083',
    type: 'Payout',
    description: 'Payout Request (Demo)',
    amountAda: 50,
    isPositive: false,
    status: 'Processing',
    dateLabel: 'Mar 27, 04:10 PM',
    dateGroup: '30D',
    note: 'Illustrative payout request preview. No real Cardano transaction initiated.',
  },
  {
    id: 'TX-1082',
    type: 'Earning',
    agentName: 'DataAnalystAI',
    description: 'Executions (520)',
    amountAda: 5,
    isPositive: true,
    status: 'Completed',
    dateLabel: 'Mar 25, 02:15 PM',
    dateGroup: '30D',
    note: 'Simulated C402 execution batch for DataAnalystAI (Demo record).',
  },
  {
    id: 'TX-1081',
    type: 'Earning',
    agentName: 'CodeGen Pro',
    description: 'Executions (3,400)',
    amountAda: 18,
    isPositive: true,
    status: 'Completed',
    dateLabel: 'Mar 19, 11:05 AM',
    dateGroup: '30D',
    note: 'Simulated C402 execution batch for CodeGen Pro (Demo record).',
  },
  {
    id: 'TX-1080',
    type: 'Payout',
    description: 'Scheduled Payout (Demo)',
    amountAda: 75,
    isPositive: false,
    status: 'Completed',
    dateLabel: 'Mar 04, 09:00 AM',
    dateGroup: '90D',
    note: 'Completed demonstration payout record.',
  },
]

export const EARNINGS_VS_PAYOUTS_SERIES: Record<
  WalletDateRange,
  EarningsPayoutPoint[]
> = {
  '7D': [
    { label: 'Mon', earningsAda: 16, payoutsAda: 0 },
    { label: 'Tue', earningsAda: 22, payoutsAda: 0 },
    { label: 'Wed', earningsAda: 19, payoutsAda: 0 },
    { label: 'Thu', earningsAda: 27, payoutsAda: 0 },
    { label: 'Fri', earningsAda: 21, payoutsAda: 0 },
    { label: 'Sat', earningsAda: 20, payoutsAda: 0 },
    { label: 'Sun', earningsAda: 23, payoutsAda: 0 },
  ],
  '30D': [
    { label: 'Mar 1', earningsAda: 95, payoutsAda: 0 },
    { label: 'Mar 5', earningsAda: 175, payoutsAda: 75 },
    { label: 'Mar 9', earningsAda: 265, payoutsAda: 0 },
    { label: 'Mar 13', earningsAda: 310, payoutsAda: 0 },
    { label: 'Mar 17', earningsAda: 290, payoutsAda: 0 },
    { label: 'Mar 21', earningsAda: 390, payoutsAda: 0 },
    { label: 'Mar 25', earningsAda: 430, payoutsAda: 50 },
    { label: 'Mar 29', earningsAda: 520, payoutsAda: 0 },
  ],
  '90D': [
    { label: 'Jan', earningsAda: 380, payoutsAda: 150 },
    { label: 'Feb', earningsAda: 520, payoutsAda: 220 },
    { label: 'Mar', earningsAda: 520, payoutsAda: 125 },
  ],
  '1Y': [
    { label: 'Q2', earningsAda: 680, payoutsAda: 300 },
    { label: 'Q3', earningsAda: 1050, payoutsAda: 520 },
    { label: 'Q4', earningsAda: 1420, payoutsAda: 740 },
    { label: 'Q1', earningsAda: 1740, payoutsAda: 890 },
  ],
}

export const C402_SETTLEMENT_STEPS = [
  {
    step: 1,
    title: 'User Execution',
    description: 'User runs your AI agent and requests a service.',
  },
  {
    step: 2,
    title: 'C402 Processing',
    description: 'Usage-based payment verification.',
  },
  {
    step: 3,
    title: 'Cardano Settlement',
    description: 'Payment settlement recorded on Cardano (Planned).',
  },
  {
    step: 4,
    title: 'Earnings to You',
    description: 'Developer revenue credited to wallet balance.',
  },
]
