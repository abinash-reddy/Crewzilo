import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Download,
  Eye,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useUserManagementStore } from '@/features/users/store/useUserManagementStore'
import type {
  CustomerPlanType,
  DemoCustomerRecord,
} from '@/features/users/types/userManagementTypes'
import { cn } from '@/lib/utils'

interface CustomersCRMPanelProps {
  compact?: boolean
  initialPlanFilter?: 'All' | CustomerPlanType
  onViewAll?: () => void
  onFeedback?: (msg: string) => void
}

export function CustomersCRMPanel({
  compact = false,
  initialPlanFilter = 'All',
  onViewAll,
  onFeedback,
}: CustomersCRMPanelProps) {
  const customers = useUserManagementStore((s) => s.customers)
  const addCustomerNote = useUserManagementStore((s) => s.addCustomerNote)

  const [search, setSearch] = useState('')
  const [planFilter, setPlanFilter] = useState<'All' | CustomerPlanType>(
    initialPlanFilter
  )
  const [sortBySpent, setSortBySpent] = useState(false)
  const [drawerCustomerId, setDrawerCustomerId] = useState<string | null>(null)
  const [newNote, setNewNote] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = customers.filter((c) => {
      if (planFilter !== 'All' && c.plan !== planFilter) return false
      if (q) {
        const hit =
          c.id.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
    return sortBySpent
      ? [...list].sort((a, b) => b.totalSpentAda - a.totalSpentAda)
      : list
  }, [customers, planFilter, search, sortBySpent])

  const visible = compact ? filtered.slice(0, 5) : filtered
  const activeDrawerCustomer: DemoCustomerRecord | null =
    customers.find((c) => c.id === drawerCustomerId) ?? null

  const handleExport = () => {
    const header = 'Customer ID,Name,Email,Plan,Executions,Total Spent (ADA),Status\n'
    const body = filtered
      .map(
        (c) =>
          `"${c.id}","${c.name}","${c.email}","${c.plan}","${c.totalExecutions}","${c.totalSpentAda.toFixed(2)}","${c.status}"`
      )
      .join('\n')
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'agentforge-demo-customers.csv'
    a.click()
    URL.revokeObjectURL(url)
    onFeedback?.('Exported customer records CSV (Demo).')
  }

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeDrawerCustomer || !newNote.trim()) return
    addCustomerNote(activeDrawerCustomer.id, newNote.trim())
    setNewNote('')
    onFeedback?.(`Added demo note for ${activeDrawerCustomer.name}.`)
  }

  return (
    <>
      <section
        aria-label="Customers CRM"
        className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
      >
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
              <Users className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-ink">
              {compact ? 'Recent Customers' : 'Customers CRM (Demo)'}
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
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search customers..."
                    className="h-8 rounded-lg border border-slate-200 pl-8 pr-2.5 text-xs"
                  />
                </div>
                <select
                  value={planFilter}
                  onChange={(e) =>
                    setPlanFilter(e.target.value as 'All' | CustomerPlanType)
                  }
                  aria-label="Filter by plan"
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
                >
                  <option value="All">All Plans</option>
                  <option value="Free">Free</option>
                  <option value="Starter">Starter</option>
                  <option value="Pro">Pro</option>
                  <option value="Enterprise">Enterprise</option>
                </select>
                <button
                  type="button"
                  onClick={() => setSortBySpent((v) => !v)}
                  className={cn(
                    'h-8 rounded-lg border px-2.5 text-xs font-medium cursor-pointer',
                    sortBySpent
                      ? 'border-emerald-200 bg-emerald-50 text-forge'
                      : 'border-slate-200 text-slate-600'
                  )}
                >
                  Sort: Top Spent
                </button>
                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </button>
              </>
            )}

            {compact && onViewAll && (
              <button
                type="button"
                onClick={onViewAll}
                className="inline-flex items-center gap-1 text-xs font-semibold text-forge hover:underline cursor-pointer"
              >
                <span>All Customers</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3">Plan</th>
                <th className="py-2 pr-3">Status</th>
                {!compact && <th className="py-2 pr-3">Executions</th>}
                <th className="py-2 pr-3">Joined On</th>
                <th className="py-2 pr-3">Last Active</th>
                <th className="py-2 pr-3">Total Spent</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map((c, idx) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-2 text-slate-400">{idx + 1}</td>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold text-ink">{c.name}</p>
                    {!compact && (
                      <p className="text-xs text-slate-400">{c.email}</p>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-forge">
                      {c.plan}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-xs font-semibold',
                        c.status === 'Active'
                          ? 'bg-emerald-50 text-forge-bright'
                          : 'bg-rose-50 text-rose-600'
                      )}
                    >
                      {c.status}
                    </span>
                  </td>
                  {!compact && (
                    <td className="py-2.5 pr-3 text-slate-600">
                      {c.totalExecutions.toLocaleString()}
                    </td>
                  )}
                  <td className="py-2.5 pr-3 text-slate-500">{c.joinedDate}</td>
                  <td className="py-2.5 pr-3 text-slate-500">{c.lastActive}</td>
                  <td className="py-2.5 pr-3 font-display font-bold text-ink">
                    {c.totalSpentAda.toFixed(2)} ADA
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => setDrawerCustomerId(c.id)}
                      aria-label={`View ${c.name} details`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-emerald-50 hover:text-forge cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {activeDrawerCustomer && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Customer ${activeDrawerCustomer.name}`}
        >
          <div
            className="fixed inset-0"
            onClick={() => setDrawerCustomerId(null)}
          />
          <div className="relative z-10 h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-forge">
                  {activeDrawerCustomer.id} · {activeDrawerCustomer.plan}
                </span>
                <h3 className="mt-1.5 font-display text-lg font-bold text-ink">
                  {activeDrawerCustomer.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {activeDrawerCustomer.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerCustomerId(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-slate-50 p-3">
                  <span className="text-slate-500">Total Spent (Demo)</span>
                  <p className="mt-0.5 font-display text-base font-bold text-forge">
                    {activeDrawerCustomer.totalSpentAda.toFixed(2)} ADA
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <span className="text-slate-500">Total Executions</span>
                  <p className="mt-0.5 font-display text-base font-bold text-ink">
                    {activeDrawerCustomer.totalExecutions.toLocaleString()}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-1.5 font-semibold text-ink">
                  Registered Agents
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {activeDrawerCustomer.registeredAgents.map((a) => (
                    <span
                      key={a}
                      className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-forge"
                    >
                      {a}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1.5 font-semibold text-ink">
                  Internal Demo Notes
                </p>
                <form onSubmit={handleAddNote} className="flex gap-2">
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    placeholder="Add internal note..."
                    className="h-8 flex-1 rounded-lg border border-slate-200 px-2.5"
                  />
                  <Button
                    type="submit"
                    className="h-8 rounded-lg bg-forge px-3 text-xs text-on-primary cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </form>
                <ul className="mt-2 space-y-1.5">
                  {activeDrawerCustomer.notes.map((n, i) => (
                    <li
                      key={i}
                      className="rounded-lg bg-slate-50 px-3 py-2 text-slate-600"
                    >
                      {n}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-3">
                <Link
                  to="/app/wallet"
                  className="font-semibold text-forge hover:underline"
                >
                  Subscriptions →
                </Link>
                <Link
                  to="/app/wallet"
                  className="font-semibold text-forge hover:underline"
                >
                  Transactions →
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
