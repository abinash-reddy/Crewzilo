import { useState } from 'react'
import { X } from 'lucide-react'
import { DeveloperLayout } from '@/components/developer/DeveloperLayout'
import { AgentRevenueTable } from '@/features/revenue/components/AgentRevenueTable'
import { C402UsageCard } from '@/features/revenue/components/C402UsageCard'
import { CardanoBanner } from '@/features/revenue/components/CardanoBanner'
import { EarningsChart } from '@/features/revenue/components/EarningsChart'
import { PayoutModal } from '@/features/revenue/components/PayoutModal'
import { PayoutWalletCard } from '@/features/revenue/components/PayoutWalletCard'
import { RecentEarnings } from '@/features/revenue/components/RecentEarnings'
import { RevenueByAgent } from '@/features/revenue/components/RevenueByAgent'
import { RevenueHeader } from '@/features/revenue/components/RevenueHeader'
import { RevenueStats } from '@/features/revenue/components/RevenueStats'
import {
  AGENT_REVENUE_RECORDS,
  RECENT_EARNINGS_TRANSACTIONS,
  REVENUE_TREND_SERIES,
} from '@/features/revenue/data/revenueMockData'
import type {
  RecentEarningTransaction,
  RevenueDateRange,
} from '@/features/revenue/types/revenueTypes'
import {
  buildRevenueCsv,
  downloadCsvFile,
} from '@/features/revenue/utils/revenueCalculations'

export function RevenueDashboardPage() {
  const [dateRange, setDateRange] = useState<RevenueDateRange>('30D')
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null)
  const [walletConnected, setWalletConnected] = useState(true)
  const [availableBalanceAda, setAvailableBalanceAda] = useState(
    REVENUE_TREND_SERIES['30D'].totalAda
  )
  const [transactions, setTransactions] = useState<RecentEarningTransaction[]>(
    RECENT_EARNINGS_TRANSACTIONS
  )
  const [payoutModalOpen, setPayoutModalOpen] = useState(false)
  const [transactionsModalOpen, setTransactionsModalOpen] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const handleExportReport = () => {
    const csv = buildRevenueCsv(AGENT_REVENUE_RECORDS)
    downloadCsvFile(`agentforge-revenue-report-${dateRange}.csv`, csv)
    setToast('Exported demonstration revenue report CSV.')
  }

  const handleRefresh = () => {
    setIsRefreshing(true)
    window.setTimeout(() => {
      setIsRefreshing(false)
      setToast('Refreshed local demonstration financial metrics.')
    }, 350)
  }

  const handleConfirmDemoPayout = (amountAda: number) => {
    setAvailableBalanceAda((prev) =>
      Math.max(0, Number((prev - amountAda).toFixed(2)))
    )
    const newTx: RecentEarningTransaction = {
      id: `tx-payout-${Date.now().toString(36)}`,
      agentId: 'codegen-pro',
      agentName: 'Demo Payout Request',
      amountAda,
      type: 'Simulated Payout',
      timestamp: 'Just now',
      status: 'Preview',
    }
    setTransactions((prev) => [newTx, ...prev])
    setToast(
      `Simulated payout of ${amountAda.toFixed(2)} ADA recorded in local preview.`
    )
  }

  return (
    <DeveloperLayout
      mobileTitle="Revenue & Earnings"
      mobileSubtitle="C402 & Cardano Demo Analytics"
    >
      <RevenueHeader
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        onExportReport={handleExportReport}
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
      />

      {toast && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-2 text-xs text-slate-700">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="font-semibold text-forge cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <RevenueStats dateRange={dateRange} />

      {/* Middle Row: Earnings Chart + Revenue by Agent Donut + Payout & Wallet */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-5">
          <EarningsChart
            dateRange={dateRange}
            onDateRangeChange={setDateRange}
          />
        </div>
        <div className="min-w-0 lg:col-span-4">
          <RevenueByAgent
            selectedAgentId={selectedAgentId}
            onSelectAgent={setSelectedAgentId}
          />
        </div>
        <div className="min-w-0 lg:col-span-3">
          <PayoutWalletCard
            walletConnected={walletConnected}
            onToggleWallet={() => setWalletConnected((prev) => !prev)}
            availableBalanceAda={availableBalanceAda}
            onOpenPayoutModal={() => setPayoutModalOpen(true)}
            onOpenTransactions={() => setTransactionsModalOpen(true)}
          />
        </div>
      </div>

      {/* Bottom Row: My Agents Revenue Table + C402 Usage + Recent Earnings */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-6">
          <AgentRevenueTable
            selectedAgentId={selectedAgentId}
            onClearAgentFilter={() => setSelectedAgentId(null)}
          />
        </div>
        <div className="min-w-0 lg:col-span-3">
          <C402UsageCard dateRange={dateRange} />
        </div>
        <div className="min-w-0 lg:col-span-3">
          <RecentEarnings
            transactions={transactions}
            onViewAll={() => setTransactionsModalOpen(true)}
          />
        </div>
      </div>

      <CardanoBanner />

      <PayoutModal
        open={payoutModalOpen}
        availableBalanceAda={availableBalanceAda}
        onClose={() => setPayoutModalOpen(false)}
        onConfirmDemoPayout={handleConfirmDemoPayout}
      />

      {/* Transaction History Modal */}
      {transactionsModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Transaction History (Demo)"
        >
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-base font-bold text-ink">
                Transaction History (Demo Data)
              </h3>
              <button
                type="button"
                onClick={() => setTransactionsModalOpen(false)}
                aria-label="Close transaction history"
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 divide-y divide-slate-100 text-xs">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div>
                    <p className="font-semibold text-ink">
                      {tx.agentName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {tx.type} · {tx.timestamp}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-ink">
                      {tx.amountAda.toFixed(2)} ADA
                    </p>
                    <p className="text-xs font-semibold text-forge-bright">
                      {tx.status}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </DeveloperLayout>
  )
}
