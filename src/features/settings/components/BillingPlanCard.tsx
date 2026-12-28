import { brand } from '@/config/brand'
import { Link } from 'react-router-dom'
import { Check, CreditCard, Crown, Download, ExternalLink, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DEMO_BILLING_PLANS,
  DEMO_INVOICES,
} from '@/features/settings/data/mockSettingsData'
import { useSettingsStore } from '@/features/settings/store/useSettingsStore'

interface BillingPlanCardProps {
  onFeedback: (msg: string) => void
}

export function BillingPlanCard({ onFeedback }: BillingPlanCardProps) {
  const { currentPlan, selectPlan } = useSettingsStore()

  const activePlan =
    DEMO_BILLING_PLANS.find((p) => p.id === currentPlan) ?? DEMO_BILLING_PLANS[2]

  const handleDownloadDemoInvoice = (invoiceId: string, planName: string, amount: string) => {
    const content = `${brand.name} Demo Invoice\nInvoice: ${invoiceId}\nPlan: ${planName}\nAmount: ${amount}\nStatus: Simulated Demo Record (No real ADA payment or subscription charge processed).\n`
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${invoiceId}.txt`
    a.click()
    URL.revokeObjectURL(url)
    onFeedback(`Downloaded demo invoice ${invoiceId}.`)
  }

  return (
    <div className="space-y-6">
      {/* Demo Notice */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-forge/20 bg-mint/50 p-4 text-xs text-slate-700">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-forge" />
        <span>
          Simulated billing preview only. No real subscription, renewal, card charge, or
          Cardano ADA payment is being processed.
        </span>
      </div>

      {/* Current Plan Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-line bg-white p-5 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 text-amber-500" />
              <h2 className="font-display text-base font-bold text-ink">
                Current Plan: {activePlan.name} (Demo)
              </h2>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-forge-bright">
              Active (Demo)
            </span>
          </div>

          <p className="mt-2 font-display text-2xl font-bold text-ink">
            {activePlan.priceLabel}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Allowance: {activePlan.executionsLimit} · Renewal placeholder: Apr 10, 2026
          </p>

          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">
                Monthly Execution Allowance (Demo)
              </span>
              <span className="font-semibold text-ink">48.2K / 50K</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-mint">
              <div className="h-full w-[86%] rounded-full bg-gradient-to-r from-forge to-forge-bright" />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/app/wallet"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-bg px-3 text-xs font-semibold text-ink hover:border-forge/40 hover:text-forge"
            >
              Monetization & Subscriptions
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/app/wallet"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-bg px-3 text-xs font-semibold text-ink hover:border-forge/40 hover:text-forge"
            >
              Payment Gateway & C402
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* C402 Usage Summary */}
        <div className="rounded-2xl border border-line bg-white p-5 shadow-xs lg:col-span-5">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-forge" />
            <h3 className="font-display text-base font-bold text-ink">
              C402 Usage Summary (Demo)
            </h3>
          </div>
          <div className="mt-4 space-y-2.5 text-xs">
            <div className="flex justify-between rounded-xl border border-line bg-bg p-3">
              <span className="text-slate-600">Pay-per-Use Executions</span>
              <span className="font-semibold text-ink">47.8K</span>
            </div>
            <div className="flex justify-between rounded-xl border border-line bg-bg p-3">
              <span className="text-slate-600">Simulated C402 Volume</span>
              <span className="font-semibold text-forge-bright">37.44 ADA</span>
            </div>
            <div className="flex justify-between rounded-xl border border-line bg-bg p-3">
              <span className="text-slate-600">Settlement Network</span>
              <span className="font-semibold text-forge">
                Cardano Preview (Demo)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Plan Comparison */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {DEMO_BILLING_PLANS.map((plan) => {
          const isCurrent = plan.id === currentPlan
          return (
            <div
              key={plan.id}
              className={`flex flex-col justify-between rounded-2xl border p-5 shadow-xs ${
                isCurrent
                  ? 'border-forge bg-[#FAF9FF]'
                  : 'border-line bg-white'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-base font-bold text-ink">
                    {plan.name}
                  </h4>
                  {plan.popular && (
                    <span className="rounded-full bg-forge px-2 py-0.5 text-xs font-semibold text-on-primary">
                      Popular
                    </span>
                  )}
                </div>
                <p className="mt-2 font-display text-xl font-bold text-ink">
                  {plan.priceLabel}
                </p>
                <p className="mt-1 text-xs text-slate-500">{plan.executionsLimit}</p>

                <ul className="mt-4 space-y-2 text-xs text-slate-600">
                  {plan.highlights.map((h) => (
                    <li key={h} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 shrink-0 text-forge-bright" />
                      {h}
                    </li>
                  ))}
                </ul>
              </div>

              <Button
                type="button"
                disabled={isCurrent}
                onClick={() => {
                  selectPlan(plan.id)
                  onFeedback(`Simulated switch to ${plan.name} plan (no real billing).`)
                }}
                className={
                  isCurrent
                    ? 'mt-5 h-9 w-full rounded-xl bg-emerald-50 text-xs font-semibold text-forge-bright'
                    : 'mt-5 h-9 w-full rounded-xl bg-forge text-xs font-semibold text-on-primary hover:bg-forge-deep'
                }
              >
                {isCurrent ? 'Current Plan' : `Simulate ${plan.name}`}
              </Button>
            </div>
          )
        })}
      </div>

      {/* Billing History */}
      <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
        <h3 className="font-display text-base font-bold text-ink">
          Demo Billing History
        </h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[500px] text-left text-xs">
            <thead>
              <tr className="border-b border-line text-slate-500">
                <th className="pb-2.5 font-semibold">Invoice ID</th>
                <th className="pb-2.5 font-semibold">Date</th>
                <th className="pb-2.5 font-semibold">Plan</th>
                <th className="pb-2.5 font-semibold">Amount</th>
                <th className="pb-2.5 font-semibold">Status</th>
                <th className="pb-2.5 text-right font-semibold">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {DEMO_INVOICES.map((inv) => (
                <tr key={inv.id} className="hover:bg-bg">
                  <td className="py-3 font-mono text-xs font-semibold text-ink">
                    {inv.id}
                  </td>
                  <td className="py-3 text-slate-600">{inv.date}</td>
                  <td className="py-3 text-slate-600">{inv.planName}</td>
                  <td className="py-3 font-semibold text-ink">{inv.amountAda}</td>
                  <td className="py-3">
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-forge-bright">
                      {inv.status}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        handleDownloadDemoInvoice(inv.id, inv.planName, inv.amountAda)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-semibold text-ink hover:border-forge/40 hover:text-forge"
                    >
                      <Download className="h-3 w-3" />
                      Download Demo Invoice
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
