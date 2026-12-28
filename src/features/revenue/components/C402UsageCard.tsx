import { Code2, Coins, FileText, Percent, Zap } from 'lucide-react'
import { REVENUE_TREND_SERIES } from '@/features/revenue/data/revenueMockData'
import type { RevenueDateRange } from '@/features/revenue/types/revenueTypes'
import { calculateC402Breakdown } from '@/features/revenue/utils/revenueCalculations'

export function C402UsageCard({ dateRange }: { dateRange: RevenueDateRange }) {
  const series = REVENUE_TREND_SERIES[dateRange]
  const breakdown = calculateC402Breakdown(series.totalAda)

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink">
            <Zap className="h-4 w-4 text-forge" />
            C402 Usage — Pay per Use
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
            Demo
          </span>
        </div>

        <dl className="mt-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <dt className="inline-flex items-center gap-1.5 text-slate-600">
              <Code2 className="h-3.5 w-3.5 text-forge" />
              Total Requests
            </dt>
            <dd className="font-bold text-ink">
              {series.executionsLabel}
            </dd>
          </div>

          <div className="flex items-center justify-between">
            <dt className="inline-flex items-center gap-1.5 text-slate-600">
              <FileText className="h-3.5 w-3.5 text-forge" />
              Total User Spending
            </dt>
            <dd className="font-bold text-ink">
              {breakdown.totalUserSpendAda.toFixed(2)} ADA
            </dd>
          </div>

          <div className="flex items-center justify-between">
            <dt className="inline-flex items-center gap-1.5 text-slate-600">
              <Coins className="h-3.5 w-3.5 text-forge-bright" />
              Your Earnings After Fees
            </dt>
            <dd className="font-bold text-forge-bright">
              {breakdown.developerEarningsAda.toFixed(2)} ADA
            </dd>
          </div>

          <div className="flex items-center justify-between">
            <dt className="inline-flex items-center gap-1.5 text-slate-600">
              <Percent className="h-3.5 w-3.5 text-slate-400" />
              Platform Fee (10%)
            </dt>
            <dd className="font-semibold text-slate-700">
              {breakdown.platformFeeAda.toFixed(2)} ADA
            </dd>
          </div>
        </dl>

        {/* Visual Breakdown Bar */}
        <div className="mt-4">
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="bg-gradient-to-r from-forge to-forge-bright"
              style={{ width: `${breakdown.developerSharePct}%` }}
              title={`Developer Earnings: ${breakdown.developerSharePct}%`}
            />
            <div
              className="bg-slate-300"
              style={{ width: `${breakdown.platformSharePct}%` }}
              title={`Platform Commission: ${breakdown.platformSharePct}%`}
            />
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-slate-500">
            <span>Developer ({breakdown.developerSharePct}%)</span>
            <span>Platform ({breakdown.platformSharePct}%)</span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 text-xs leading-relaxed text-slate-600">
        <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forge" />
        <span>
          C402 enables usage-based payments for AI agent executions on Cardano.
        </span>
      </div>
    </div>
  )
}
