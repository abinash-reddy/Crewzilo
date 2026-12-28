import { ArrowDownCircle, Clock, Layers, Wallet } from 'lucide-react'
import type { WalletBalanceSummary } from '@/features/wallet/utils/walletCalculations'

export function WalletOverview({
  balances,
}: {
  balances: WalletBalanceSummary
}) {
  const rows = [
    {
      label: 'Total Earnings',
      value: `${balances.totalEarningsAda.toFixed(2)} ADA`,
      icon: ArrowDownCircle,
      valueClass: 'text-forge-bright',
    },
    {
      label: 'Payouts Requested',
      value: `${balances.payoutsRequestedAda.toFixed(2)} ADA`,
      icon: Layers,
      valueClass: 'text-ink',
    },
    {
      label: 'Pending Settlement',
      value: `${balances.pendingSettlementAda.toFixed(2)} ADA`,
      icon: Clock,
      valueClass: 'text-ink',
    },
    {
      label: 'Available Balance',
      value: `${balances.availableBalanceAda.toFixed(2)} ADA`,
      icon: Wallet,
      valueClass: 'text-forge',
    },
  ]

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex items-center justify-between gap-2 pb-2">
        <h2 className="font-display text-sm font-bold text-ink">
          Wallet Overview
        </h2>
        <span className="text-xs font-medium text-slate-400">
          Demo data
        </span>
      </div>

      <dl className="divide-y divide-slate-100 text-xs">
        {rows.map((row) => {
          const Icon = row.icon
          return (
            <div
              key={row.label}
              className="flex items-center justify-between gap-2 py-2.5"
            >
              <dt className="inline-flex items-center gap-2 text-slate-600">
                <Icon className="h-3.5 w-3.5 text-forge" />
                {row.label}
              </dt>
              <dd className={`font-display font-bold ${row.valueClass}`}>
                {row.value}
              </dd>
            </div>
          )
        })}
      </dl>
    </div>
  )
}
