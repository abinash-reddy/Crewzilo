import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { WalletTransaction } from '@/features/wallet/types/walletTypes'

interface TransactionDetailsModalProps {
  transaction: WalletTransaction | null
  onClose: () => void
}

export function TransactionDetailsModal({
  transaction,
  onClose,
}: TransactionDetailsModalProps) {
  if (!transaction) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Transaction Details (Demo)"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-display text-base font-bold text-ink">
            {transaction.id} · Demo Record
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction details"
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <dl className="mt-4 space-y-2.5 text-xs">
          <div className="flex justify-between">
            <dt className="text-slate-500">Type</dt>
            <dd className="font-semibold text-ink">{transaction.type}</dd>
          </div>
          {transaction.agentName && (
            <div className="flex justify-between">
              <dt className="text-slate-500">Agent</dt>
              <dd className="font-semibold text-ink">
                {transaction.agentName}
              </dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-slate-500">Description</dt>
            <dd className="font-medium text-slate-700">
              {transaction.description}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">Amount (Demo)</dt>
            <dd className="font-bold text-ink">
              {transaction.isPositive ? '+' : '-'}
              {transaction.amountAda.toFixed(2)} ADA
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">Status</dt>
            <dd className="font-semibold text-forge-bright">
              {transaction.status}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">Date &amp; Time</dt>
            <dd className="text-slate-700">{transaction.dateLabel}</dd>
          </div>
        </dl>

        <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
          {transaction.note}
        </p>

        <Button
          variant="outline"
          size="sm"
          onClick={onClose}
          className="mt-4 w-full"
        >
          Close
        </Button>
      </div>
    </div>
  )
}
