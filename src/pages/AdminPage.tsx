import { PageHero } from '@/components/ui/PageHero'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  CreditCard,
  FileSearch,
  RefreshCw,
  Scale,
  Server,
  Users,
  Wallet,
} from 'lucide-react'
import { aiApi, type AiProviderId } from '@/features/ai/api/aiApi'
import { walletApi } from '@/features/wallet/api/walletApi'

type AdminTab =
  | 'users'
  | 'moderation'
  | 'payments'
  | 'disputes'
  | 'payouts'
  | 'providers'
  | 'audit'
  | 'health'

const TABS: { id: AdminTab; label: string; icon: typeof Users }[] = [
  { id: 'users', label: 'Users', icon: Users },
  { id: 'moderation', label: 'Moderation', icon: Bot },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'disputes', label: 'Disputes', icon: Scale },
  { id: 'payouts', label: 'Payouts', icon: Wallet },
  { id: 'providers', label: 'Providers', icon: Server },
  { id: 'audit', label: 'Audit log', icon: FileSearch },
  { id: 'health', label: 'Health', icon: Activity },
]

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ??
  'http://localhost:4000/api/v1'

interface HealthPayload {
  service: string
  version: string
  uptimeSeconds: number
  dependencies: Record<string, { status?: string; reason?: string; latencyMs?: number }>
}

export function AdminPage() {
  const [tab, setTab] = useState<AdminTab>('health')
  const [testResults, setTestResults] = useState<Record<string, { keyStatus: string; listedModelCount: number }>>({})
  const [grantUserId, setGrantUserId] = useState('')
  const [grantCurrency, setGrantCurrency] = useState<'INR' | 'ADA'>('INR')
  const [grantAmount, setGrantAmount] = useState('1000')
  const [grantReason, setGrantReason] = useState('Preview testing credits')
  const [grantNotice, setGrantNotice] = useState<string | null>(null)
  const queryClient = useQueryClient()

  const healthQuery = useQuery({
    queryKey: ['admin-system-health'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/health`)
      const json = (await res.json()) as { success: boolean; data: HealthPayload }
      if (!res.ok || !json.success) {
        throw new Error('Failed to load system health')
      }
      return json.data
    },
    enabled: tab === 'health',
  })

  const providersQuery = useQuery({
    queryKey: ['admin-providers'],
    queryFn: () => aiApi.adminProviders(),
    enabled: tab === 'providers',
  })

  const reconcileQuery = useQuery({
    queryKey: ['admin-ledger-reconcile'],
    queryFn: () => walletApi.adminReconcile(),
    enabled: tab === 'payments',
    retry: false,
  })

  const toggleModelMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => aiApi.adminToggleModel(id, enabled),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-providers'] })
    },
  })

  const testProviderMutation = useMutation({
    mutationFn: (providerId: AiProviderId) => aiApi.adminTestProvider(providerId),
    onSuccess: (data) => {
      setTestResults((prev) => ({
        ...prev,
        [data.result.provider]: {
          keyStatus: data.result.keyStatus,
          listedModelCount: data.result.listedModelCount,
        },
      }))
      void queryClient.invalidateQueries({ queryKey: ['admin-providers'] })
    },
  })

  const grantMutation = useMutation({
    mutationFn: () =>
      walletApi.adminGrantCredits({
        userId: grantUserId.trim(),
        currency: grantCurrency,
        amountMinor: Number(grantAmount),
        reason: grantReason.trim(),
      }),
    onSuccess: (res) => {
      setGrantNotice(`Granted (tx ${res.grant.transactionId.slice(0, 8)}…, deduplicated=${res.grant.deduplicated}).`)
      void queryClient.invalidateQueries({ queryKey: ['admin-ledger-reconcile'] })
    },
    onError: (err: Error) => setGrantNotice(`Grant failed: ${err.message}`),
  })

  return (
    <div className="space-y-6">
      <PageHero
        art="shield"
        title="Admin console"
        description="Providers, moderation, payouts, the ledger and the health of the platform."
      />
      <div className="rounded-2xl border border-line bg-white p-3 shadow-card">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t) => {
            const Icon = t.icon
            const active = tab === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-forge text-on-primary'
                    : 'border border-line bg-white text-ink-soft hover:bg-mist hover:text-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            )
          })}
        </div>
      </div>

      {tab === 'payments' ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-white p-6 shadow-card space-y-4">
            <div>
              <h2 className="font-brand text-lg font-semibold text-ink">Grant Credits (Ledger)</h2>
              <p className="text-xs text-ink-soft">
                Posts an idempotent, audited double-entry grant in minor units (INR paise or ADA lovelace).
              </p>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                value={grantUserId}
                onChange={(e) => setGrantUserId(e.target.value)}
                placeholder="Target User UUID"
                className="h-9 w-full rounded-xl border border-line px-3 font-mono text-xs text-ink outline-none focus:border-forge"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={grantCurrency}
                  onChange={(e) => setGrantCurrency(e.target.value as 'INR' | 'ADA')}
                  className="h-9 rounded-xl border border-line bg-white px-3 text-xs text-ink outline-none focus:border-forge"
                >
                  <option value="INR">INR (paise)</option>
                  <option value="ADA">ADA (lovelace)</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={grantAmount}
                  onChange={(e) => setGrantAmount(e.target.value)}
                  className="h-9 rounded-xl border border-line px-3 font-mono text-xs text-ink outline-none focus:border-forge"
                />
              </div>
              <input
                type="text"
                value={grantReason}
                onChange={(e) => setGrantReason(e.target.value)}
                placeholder="Audit reason"
                className="h-9 w-full rounded-xl border border-line px-3 text-xs text-ink outline-none focus:border-forge"
              />
              <button
                type="button"
                disabled={grantMutation.isPending || !grantUserId.trim()}
                onClick={() => grantMutation.mutate()}
                className="h-9 rounded-xl bg-forge px-4 text-xs font-semibold text-on-primary hover:bg-forge-deep disabled:opacity-50 cursor-pointer"
              >
                Grant credits
              </button>
              {grantNotice && (
                <p className="rounded-lg bg-mist px-3 py-2 text-xs text-ink">{grantNotice}</p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-brand text-lg font-semibold text-ink">Ledger Reconciliation</h2>
                <p className="text-xs text-ink-soft">
                  Recomputes every account balance from ledger_entries and checks for mismatches.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void reconcileQuery.refetch()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-ink hover:bg-mist cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Run check
              </button>
            </div>
            {reconcileQuery.isLoading ? (
              <p className="text-xs text-ink-soft">Checking ledger invariants...</p>
            ) : reconcileQuery.isError ? (
              <p className="text-xs text-red-600">{(reconcileQuery.error as Error).message}</p>
            ) : reconcileQuery.data ? (
              <div className="rounded-xl border border-line bg-mist/40 p-4">
                <p className="font-brand text-base font-semibold text-ink">
                  {reconcileQuery.data.healthy
                    ? 'All balances match entries (0 mismatches)'
                    : `${reconcileQuery.data.mismatches.length} mismatch(es) detected`}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      ) : tab === 'providers' ? (
        <div className="space-y-6">
          <div className="rounded-2xl border border-line bg-white p-6 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-brand text-lg font-semibold text-ink">AI Providers</h2>
                <p className="text-xs text-ink-soft">
                  Test server-side provider connections and toggle which models are enabled in the studio.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void providersQuery.refetch()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-ink hover:bg-mist cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>

            {providersQuery.isLoading ? (
              <p className="mt-4 text-xs text-ink-soft">Loading provider status &amp; model catalog...</p>
            ) : providersQuery.isError ? (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {(providersQuery.error as Error).message}
              </div>
            ) : providersQuery.data ? (
              <>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {providersQuery.data.providers.map((p) => {
                    const tested = testResults[p.id]
                    return (
                      <div key={p.id} className="rounded-xl border border-line bg-mist/40 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-brand text-sm font-semibold text-ink">{p.label}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-xs font-semibold uppercase ${
                              p.isFreeTier
                                ? 'bg-mint text-forge-deep'
                                : 'bg-spark-soft text-wait'
                            }`}
                          >
                            {p.isFreeTier ? 'Free tier' : 'BYOK only'}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-xs text-ink-soft">
                          Server key: {tested?.keyStatus ?? p.server.keyStatus}
                        </p>
                        {tested && (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-green-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Tested ({tested.listedModelCount} models listed)
                          </p>
                        )}
                        <div className="mt-3">
                          <button
                            type="button"
                            disabled={testProviderMutation.isPending}
                            onClick={() => testProviderMutation.mutate(p.id)}
                            className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink hover:bg-mist disabled:opacity-50 cursor-pointer"
                          >
                            Test connection
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>

                <div className="mt-6">
                  <h3 className="font-brand text-sm font-semibold text-ink">
                    Registered Models ({providersQuery.data.models.length})
                  </h3>
                  <div className="mt-3 overflow-x-auto rounded-xl border border-line">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-line bg-mist/50 text-xs uppercase text-ink-soft">
                        <tr>
                          <th className="px-3 py-2">Provider</th>
                          <th className="px-3 py-2">Model</th>
                          <th className="px-3 py-2">Tier</th>
                          <th className="px-3 py-2">Context</th>
                          <th className="px-3 py-2">Tools</th>
                          <th className="px-3 py-2 text-right">Enabled</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {providersQuery.data.models.map((m) => (
                          <tr key={m.id} className="hover:bg-mist/20">
                            <td className="px-3 py-2 font-medium text-ink">{m.providerLabel}</td>
                            <td className="px-3 py-2">
                              <div className="font-medium text-ink">{m.displayName}</div>
                              <div className="font-mono text-xs text-ink-soft">{m.modelId}</div>
                            </td>
                            <td className="px-3 py-2">
                              <span
                                className={`rounded px-1.5 py-0.5 text-xs font-semibold uppercase ${
                                  m.isFreeTier
                                    ? 'bg-mint text-forge-deep'
                                    : 'bg-spark-soft text-wait'
                                }`}
                              >
                                {m.isFreeTier ? 'Free' : 'BYOK'}
                              </span>
                            </td>
                            <td className="px-3 py-2 font-mono text-ink-soft">
                              {m.contextWindow ? m.contextWindow.toLocaleString() : '—'}
                            </td>
                            <td className="px-3 py-2 text-ink-soft">
                              {m.supportsTools ? 'Yes' : 'No'}
                            </td>
                            <td className="px-3 py-2 text-right">
                              <button
                                type="button"
                                disabled={toggleModelMutation.isPending}
                                onClick={() =>
                                  toggleModelMutation.mutate({ id: m.id, enabled: !m.enabled })
                                }
                                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                                  m.enabled
                                    ? 'bg-green-100 text-green-800 hover:bg-green-200'
                                    : 'bg-mist text-ink-soft hover:bg-line'
                                }`}
                              >
                                {m.enabled ? 'Enabled' : 'Disabled'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : null}
          </div>
        </div>
      ) : tab === 'health' ? (
        <div className="rounded-2xl border border-line bg-white p-6 shadow-card">
          <h2 className="font-brand text-lg font-semibold text-ink">System Health</h2>
          {healthQuery.isLoading ? (
            <p className="mt-4 text-xs text-ink-soft">Checking service dependencies...</p>
          ) : healthQuery.isError ? (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {(healthQuery.error as Error).message}
            </div>
          ) : healthQuery.data ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(healthQuery.data.dependencies).map(([name, info]) => (
                <div key={name} className="rounded-xl border border-line bg-mist/40 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
                    {name}
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold text-ink">
                    {info.status ?? 'unknown'}
                  </p>
                  {typeof info.latencyMs === 'number' && (
                    <p className="mt-0.5 font-mono text-xs text-ink-soft">
                      {info.latencyMs} ms
                    </p>
                  )}
                  {info.reason && (
                    <p className="mt-1 text-xs text-ink-soft">{info.reason}</p>
                  )}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center">
          <p className="font-brand text-base font-semibold text-ink capitalize">
            {tab} queue is empty
          </p>
          <p className="mt-1 text-xs text-ink-soft">
            No pending items in the {tab} queue.
          </p>
        </div>
      )}
    </div>
  )
}
