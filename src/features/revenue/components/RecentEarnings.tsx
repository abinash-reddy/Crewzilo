import { CheckCircle2 } from 'lucide-react'
import type { RecentEarningTransaction } from '@/features/revenue/types/revenueTypes'

interface RecentEarningsProps {
  transactions: RecentEarningTransaction[]
  onViewAll: () => void
}

export function RecentEarnings({
  transactions,
  onViewAll,
}: RecentEarningsProps) {
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold text-ink">
            Recent Earnings
          </h2>
          <button
            type="button"
            onClick={onViewAll}
            className="text-xs font-semibold text-forge hover:underline cursor-pointer"
          >
            View All →
          </button>
        </div>

        <ul className="mt-3 divide-y divide-slate-100">
          {transactions.slice(0, 4).map((tx) => (
            <li
              key={tx.id}
              className="flex items-center justify-between gap-2 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-forge-bright" />
                <div className="min-w-0">
                  <p className="truncate font-display text-xs font-semibold text-ink">
                    {tx.agentName}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {tx.type} · {tx.timestamp}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <p className="font-display text-xs font-bold text-ink">
                  {tx.amountAda.toFixed(2)} ADA
                </p>
                <p className="text-xs font-medium text-forge-bright">
                  {tx.status}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-2 border-t border-slate-100 pt-2.5 text-xs text-slate-400">
        Demonstration records only. No on-chain hashes fabricated.
      </p>
    </div>
  )
}
