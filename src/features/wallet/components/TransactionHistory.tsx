import { useMemo, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  MoreHorizontal,
  Search,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { downloadCsvFile } from '@/features/revenue/utils/revenueCalculations'
import { TransactionDetailsModal } from '@/features/wallet/components/TransactionDetailsModal'
import { useWalletStore } from '@/features/wallet/store/useWalletStore'
import type { WalletTransaction } from '@/features/wallet/types/walletTypes'
import { buildWalletTransactionsCsv } from '@/features/wallet/utils/walletCalculations'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 5

export function TransactionHistory() {
  const transactions = useWalletStore((s) => s.transactions)

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('All')
  const [statusFilter, setStatusFilter] = useState<string>('All')
  const [dateFilter, setDateFilter] = useState<string>('All')
  const [page, setPage] = useState(1)
  const [selectedTx, setSelectedTx] = useState<WalletTransaction | null>(null)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return transactions.filter((tx) => {
      const matchesQuery =
        !q ||
        tx.id.toLowerCase().includes(q) ||
        (tx.agentName ?? '').toLowerCase().includes(q) ||
        tx.description.toLowerCase().includes(q)
      const matchesType = typeFilter === 'All' || tx.type === typeFilter
      const matchesStatus =
        statusFilter === 'All' || tx.status === statusFilter
      const matchesDate =
        dateFilter === 'All' ||
        (dateFilter === '7D' && tx.dateGroup === '7D') ||
        (dateFilter === '30D' &&
          (tx.dateGroup === '7D' || tx.dateGroup === '30D'))
      return matchesQuery && matchesType && matchesStatus && matchesDate
    })
  }, [transactions, search, typeFilter, statusFilter, dateFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageRows = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  )

  const handleExportCsv = () => {
    const csv = buildWalletTransactionsCsv(filtered)
    downloadCsvFile('agentforge-wallet-transactions-demo.csv', csv)
  }

  return (
    <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-bold text-ink">
            Transaction History{' '}
            <span className="font-normal text-slate-400">
              ({filtered.length} demo)
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            Demonstration records only — no live blockchain hashes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search ID or agent..."
              aria-label="Search transactions"
              className="h-8 w-36 rounded-lg border border-slate-200 bg-white pl-8 pr-2 text-xs outline-none focus:border-forge"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value)
              setPage(1)
            }}
            aria-label="Filter by transaction type"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 outline-none cursor-pointer"
          >
            <option value="All">All Types</option>
            <option value="Earning">Earning</option>
            <option value="Payout">Payout</option>
            <option value="Transfer">Transfer</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
            aria-label="Filter by status"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 outline-none cursor-pointer"
          >
            <option value="All">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="Processing">Processing</option>
            <option value="Demo">Demo</option>
          </select>

          <select
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value)
              setPage(1)
            }}
            aria-label="Filter by date"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 outline-none cursor-pointer"
          >
            <option value="All">All Dates</option>
            <option value="7D">Last 7 Days</option>
            <option value="30D">Last 30 Days</option>
          </select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="h-8 px-2.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      {pageRows.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
          No matching demonstration transactions.
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <th className="pb-2.5 pr-3">Transaction ID</th>
                <th className="pb-2.5 pr-3">Type</th>
                <th className="pb-2.5 pr-3">Agent / Description</th>
                <th className="pb-2.5 pr-3">Amount (ADA)</th>
                <th className="pb-2.5 pr-3">Status</th>
                <th className="pb-2.5 pr-3">Date &amp; Time</th>
                <th className="pb-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/60">
                  <td className="py-3 pr-3 font-mono font-semibold text-ink">
                    {tx.id}
                  </td>
                  <td className="py-3 pr-3">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold',
                        tx.isPositive
                          ? 'bg-emerald-50 text-forge-bright'
                          : 'bg-emerald-50 text-forge'
                      )}
                    >
                      {tx.isPositive ? (
                        <ArrowDownLeft className="h-3 w-3" />
                      ) : (
                        <ArrowUpRight className="h-3 w-3" />
                      )}
                      {tx.type}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-slate-700">
                    {tx.agentName ? (
                      <>
                        <strong className="font-semibold text-ink">
                          {tx.agentName}
                        </strong>{' '}
                        <span className="text-slate-500">
                          — {tx.description}
                        </span>
                      </>
                    ) : (
                      tx.description
                    )}
                  </td>
                  <td
                    className={cn(
                      'py-3 pr-3 font-bold',
                      tx.isPositive ? 'text-forge-bright' : 'text-ink'
                    )}
                  >
                    {tx.isPositive ? '+' : '-'}
                    {tx.amountAda.toFixed(2)} ADA
                  </td>
                  <td className="py-3 pr-3">
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                        tx.status === 'Completed'
                          ? 'bg-emerald-50 text-forge-bright'
                          : tx.status === 'Processing'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-emerald-50 text-forge'
                      )}
                    >
                      {tx.status}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-slate-500">{tx.dateLabel}</td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedTx(tx)}
                      aria-label={`View details for ${tx.id}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-forge cursor-pointer"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
          <span className="text-slate-500">
            Page {safePage} of {totalPages}
          </span>
          <div className="flex gap-1.5">
            <Button
              variant="outline"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="h-7 px-2.5 text-xs"
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="h-7 px-2.5 text-xs"
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <TransactionDetailsModal
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
      />
    </div>
  )
}
