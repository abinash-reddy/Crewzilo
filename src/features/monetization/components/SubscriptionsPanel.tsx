import { useMemo, useState } from 'react'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  MoreHorizontal,
  Search,
  Users,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useMonetizationStore } from '@/features/monetization/store/useMonetizationStore'
import type {
  SubscriptionRecord,
  SubscriptionStatus,
} from '@/features/monetization/types/monetizationTypes'
import { cn } from '@/lib/utils'

interface SubscriptionsPanelProps {
  compact?: boolean
  onViewAll?: () => void
  onFeedback?: (msg: string) => void
}

export function SubscriptionsPanel({
  compact = false,
  onViewAll,
  onFeedback,
}: SubscriptionsPanelProps) {
  const subscriptions = useMonetizationStore((s) => s.subscriptions)
  const cancelSubscription = useMonetizationStore((s) => s.cancelSubscription)
  const reactivateSubscription = useMonetizationStore(
    (s) => s.reactivateSubscription
  )
  const changeSubscriptionPlan = useMonetizationStore(
    (s) => s.changeSubscriptionPlan
  )

  const [search, setSearch] = useState('')
  const [planFilter, setPlanFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState<'All' | SubscriptionStatus>(
    'All'
  )
  const [page, setPage] = useState(1)
  const [detailSub, setDetailSub] = useState<SubscriptionRecord | null>(null)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [confirmCancel, setConfirmCancel] =
    useState<SubscriptionRecord | null>(null)
  const [planChangeTarget, setPlanChangeTarget] =
    useState<SubscriptionRecord | null>(null)
  const [nextPlanName, setNextPlanName] = useState('Pro')

  const pageSize = compact ? 5 : 6

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return subscriptions.filter((s) => {
      if (planFilter !== 'All' && s.plan !== planFilter) return false
      if (statusFilter !== 'All' && s.status !== statusFilter) return false
      if (q) {
        const hit =
          s.id.toLowerCase().includes(q) ||
          s.customer.toLowerCase().includes(q) ||
          s.agent.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [subscriptions, planFilter, statusFilter, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const rows = compact
    ? filtered.slice(0, 5)
    : filtered.slice((safePage - 1) * pageSize, safePage * pageSize)

  const handleExportCsv = () => {
    const header = 'ID,Customer,Agent,Plan,Amount (ADA),Interval,Status,Start Date,Next Renewal\n'
    const body = filtered
      .map(
        (s) =>
          `"${s.id}","${s.customer}","${s.agent}","${s.plan}","${s.amountAda.toFixed(2)}","${s.billingInterval}","${s.status}","${s.startDate}","${s.nextRenewal}"`
      )
      .join('\n')
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'agentforge-demo-subscriptions.csv'
    a.click()
    URL.revokeObjectURL(url)
    onFeedback?.('Exported demonstration subscriptions CSV.')
  }

  return (
    <>
      <section
        aria-label="Subscriptions"
        className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
      >
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
              <Users className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-ink">
              {compact ? 'Recent Subscriptions' : 'Subscriptions (Demo)'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!compact && (
              <>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value)
                      setPage(1)
                    }}
                    placeholder="Search customer or ID..."
                    className="h-8 rounded-lg border border-slate-200 pl-8 pr-2.5 text-xs"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(
                      e.target.value as 'All' | SubscriptionStatus
                    )
                    setPage(1)
                  }}
                  aria-label="Filter by status"
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
                >
                  <option value="All">All Statuses</option>
                  <option value="Active">Active</option>
                  <option value="Trial">Trial</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:text-forge cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </button>
              </>
            )}

            <select
              value={planFilter}
              onChange={(e) => {
                setPlanFilter(e.target.value)
                setPage(1)
              }}
              aria-label="Filter by plan"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
            >
              <option value="All">All Plans</option>
              <option value="Pro">Pro</option>
              <option value="Starter">Starter</option>
              <option value="Enterprise">Enterprise</option>
            </select>

            {compact && onViewAll && (
              <button
                type="button"
                onClick={onViewAll}
                className="inline-flex items-center gap-1 text-xs font-semibold text-forge hover:underline cursor-pointer"
              >
                <span>View All</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
                <th className="py-2 pr-3">#</th>
                <th className="py-2 pr-3">Customer (Demo)</th>
                {!compact && <th className="py-2 pr-3">Agent</th>}
                <th className="py-2 pr-3">Plan</th>
                <th className="py-2 pr-3">Amount (ADA)</th>
                <th className="py-2 pr-3">Billing</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Start Date</th>
                <th className="py-2 pr-3">Next Renewal</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((sub) => (
                <tr key={sub.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-3 font-mono text-xs font-semibold text-slate-500">
                    {sub.id}
                  </td>
                  <td className="py-2.5 pr-3 font-semibold text-ink">
                    {sub.customer}
                  </td>
                  {!compact && (
                    <td className="py-2.5 pr-3 text-slate-600">{sub.agent}</td>
                  )}
                  <td className="py-2.5 pr-3">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-xs font-semibold',
                        sub.plan === 'Pro'
                          ? 'bg-emerald-50 text-forge'
                          : sub.plan === 'Enterprise'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-emerald-50 text-forge-deep'
                      )}
                    >
                      {sub.plan}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-display font-bold text-ink">
                    {sub.amountAda.toFixed(2)} ADA
                  </td>
                  <td className="py-2.5 pr-3 text-slate-500">
                    {sub.billingInterval}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-xs font-semibold',
                        sub.status === 'Active'
                          ? 'bg-emerald-50 text-forge-bright'
                          : sub.status === 'Cancelled'
                            ? 'bg-rose-50 text-rose-600'
                            : 'bg-amber-50 text-amber-700'
                      )}
                    >
                      {sub.status}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-slate-500">
                    {sub.startDate}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-500">
                    {sub.nextRenewal}
                  </td>
                  <td className="py-2.5 text-right">
                    <div className="relative inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDetailSub(sub)}
                        aria-label={`View ${sub.id}`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-emerald-50 hover:text-forge cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenMenuId((prev) =>
                            prev === sub.id ? null : sub.id
                          )
                        }
                        aria-label={`More actions for ${sub.id}`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
                      >
                        <MoreHorizontal className="h-3.5 w-3.5" />
                      </button>

                      {openMenuId === sub.id && (
                        <div className="absolute right-0 top-8 z-30 w-40 rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-lg">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null)
                              setDetailSub(sub)
                            }}
                            className="flex w-full rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            View Details
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null)
                              setPlanChangeTarget(sub)
                              setNextPlanName(sub.plan)
                            }}
                            className="flex w-full rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            Change Plan (Demo)
                          </button>
                          {sub.status === 'Cancelled' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null)
                                reactivateSubscription(sub.id)
                                onFeedback?.(
                                  `Reactivated demo subscription ${sub.id}.`
                                )
                              }}
                              className="flex w-full rounded-lg px-2.5 py-1.5 text-xs font-medium text-forge-bright hover:bg-emerald-50 cursor-pointer"
                            >
                              Reactivate (Demo)
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null)
                                setConfirmCancel(sub)
                              }}
                              className="flex w-full rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              Cancel (Demo)
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!compact && totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
            <span className="text-slate-500">
              Page {safePage} of {totalPages}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {detailSub && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Subscription ${detailSub.id}`}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-base font-bold text-ink">
                Subscription {detailSub.id} (Demo)
              </h3>
              <button
                type="button"
                onClick={() => setDetailSub(null)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2 text-xs">
              {[
                ['Customer (Demo)', detailSub.customer],
                ['Agent', detailSub.agent],
                ['Plan', detailSub.plan],
                ['Amount', `${detailSub.amountAda.toFixed(2)} ADA`],
                ['Interval', detailSub.billingInterval],
                ['Status', detailSub.status],
                ['Start Date', detailSub.startDate],
                ['Next Renewal', detailSub.nextRenewal],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="flex justify-between rounded-xl bg-slate-50 px-3 py-2"
                >
                  <span className="text-slate-500">{k}</span>
                  <span className="font-semibold text-ink">{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {confirmCancel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Cancel Subscription"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="font-display text-base font-bold text-ink">
              Cancel {confirmCancel.id}?
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              This updates the local demo subscription status to Cancelled. No
              real billing cancellation occurs.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmCancel(null)}
                className="h-8 rounded-xl text-xs cursor-pointer"
              >
                Keep Active
              </Button>
              <Button
                type="button"
                onClick={() => {
                  cancelSubscription(confirmCancel.id)
                  onFeedback?.(
                    `Cancelled demo subscription ${confirmCancel.id}.`
                  )
                  setConfirmCancel(null)
                }}
                className="h-8 rounded-xl bg-rose-600 px-3 text-xs text-white cursor-pointer"
              >
                Confirm Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      {planChangeTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Change Subscription Plan"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="font-display text-base font-bold text-ink">
              Change Plan for {planChangeTarget.id}
            </h3>
            <div className="mt-3 text-xs">
              <label className="mb-1 block font-semibold text-slate-600">
                Select Demo Plan
              </label>
              <select
                value={nextPlanName}
                onChange={(e) => setNextPlanName(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5"
              >
                <option value="Starter">Starter (10.00 ADA)</option>
                <option value="Pro">Pro (50.00 ADA)</option>
                <option value="Enterprise">Enterprise (56.16 ADA)</option>
              </select>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPlanChangeTarget(null)}
                className="h-8 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => {
                  const amt =
                    nextPlanName === 'Starter'
                      ? 10
                      : nextPlanName === 'Pro'
                        ? 50
                        : 56.16
                  changeSubscriptionPlan(planChangeTarget.id, nextPlanName, amt)
                  onFeedback?.(
                    `Updated ${planChangeTarget.id} to ${nextPlanName} (Demo).`
                  )
                  setPlanChangeTarget(null)
                }}
                className="h-8 rounded-xl bg-forge px-3 text-xs text-on-primary cursor-pointer"
              >
                Save Plan Change
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
