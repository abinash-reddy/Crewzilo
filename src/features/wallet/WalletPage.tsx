import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { MoneyExplained } from '@/features/wallet/components/MoneyExplained'
import { ReceivingAddress } from '@/features/wallet/components/ReceivingAddress'
import { PaymentGuideAndGlossary } from '@/features/wallet/components/PaymentGuideAndGlossary'
import { useSearchParams } from 'react-router-dom'
import {
  CheckCircle2,
  CreditCard,
  FileCheck2,
  Layers,
  ListOrdered,
  Wallet,
} from 'lucide-react'
import { DeveloperLayout } from '@/components/developer/DeveloperLayout'
import { walletApi } from '@/features/wallet/api/walletApi'
import { AddCreditsCard } from '@/features/wallet/components/AddCreditsCard'
import { WalletHeader } from '@/features/wallet/components/WalletHeader'
import { LinkWalletCard } from '@/features/wallet/components/LinkWalletCard'

type WalletTab = 'balance' | 'transactions' | 'subscriptions' | 'cardano' | 'receipts'

const WALLET_TABS: { id: WalletTab; label: string; icon: typeof Wallet }[] = [
  { id: 'balance', label: 'Balance', icon: Wallet },
  { id: 'transactions', label: 'Transactions', icon: ListOrdered },
  { id: 'subscriptions', label: 'Subscriptions', icon: Layers },
  { id: 'cardano', label: 'Cardano & C402', icon: CreditCard },
  { id: 'receipts', label: 'Receipts', icon: FileCheck2 },
]

export function WalletPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab') as WalletTab | null
  const activeTab: WalletTab = WALLET_TABS.some((t) => t.id === rawTab)
    ? (rawTab as WalletTab)
    : 'balance'

  const setTab = (next: WalletTab) => {
    setSearchParams(next === 'balance' ? {} : { tab: next }, { replace: true })
  }

  const [toast, setToast] = useState<string | null>(null)
  const [depositAda, setDepositAda] = useState('5')
  const [receiptPayload, setReceiptPayload] = useState('')
  const [receiptSig, setReceiptSig] = useState('')
  const [receiptResult, setReceiptResult] = useState<boolean | null>(null)


  const liveBalanceQuery = useQuery({
    queryKey: ['wallet-live-balance'],
    queryFn: () => walletApi.getBalance(),
    retry: false,
  })

  const liveTxQuery = useQuery({
    queryKey: ['wallet-live-transactions'],
    queryFn: () => walletApi.getTransactions(),
    enabled: activeTab === 'transactions',
    retry: false,
  })

  const subsQuery = useQuery({
    queryKey: ['wallet-live-subscriptions'],
    queryFn: () => walletApi.getSubscriptions(),
    enabled: activeTab === 'subscriptions',
    retry: false,
  })

  const topUpQuery = useQuery({ queryKey: ['wallet-topup-options'], queryFn: walletApi.getTopUpOptions, staleTime: 60_000, retry: false })

  const cardanoStatusQuery = useQuery({
    queryKey: ['cardano-status'],
    queryFn: () => walletApi.getCardanoStatus(),
    enabled: activeTab === 'cardano',
    retry: false,
  })

  const depositMutation = useMutation({
    mutationFn: (lovelace: number) => walletApi.createDepositIntent(lovelace),
    onSuccess: (res) => {
      setToast(
        `Saved: ${(Number(res.intent.amount_minor) / 1_000_000).toFixed(2)} ADA on ${res.network}.`
      )
    },
    onError: (err: Error) => setToast(`The plan could not be saved: ${err.message}`),
  })

  const verifyReceiptMutation = useMutation({
    mutationFn: () => {
      const parsed = JSON.parse(receiptPayload) as Record<string, unknown>
      return walletApi.verifyReceipt(parsed, receiptSig.trim())
    },
    onSuccess: (res) => setReceiptResult(res.valid),
    onError: (err: Error) => {
      setReceiptResult(null)
      setToast(`Receipt verification error: ${err.message}`)
    },
  })

  const liveBal = liveBalanceQuery.data?.balance

  return (
    <DeveloperLayout mobileTitle="Wallet & Billing" mobileSubtitle="Credits, Cardano & C402">
      <WalletHeader />

      {/* Cobalt-on-white section tabs matching PDF page map (/app/wallet?tab=...) */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-line bg-white p-2 shadow-card">
        {WALLET_TABS.map((t) => {
          const Icon = t.icon
          const active = activeTab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-forge text-on-primary shadow-sm'
                  : 'text-ink-soft hover:bg-mist hover:text-ink'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          )
        })}
      </div>

      {toast && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-forge/20 bg-mint/60 px-4 py-2.5 text-xs text-forge-deep">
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

      {liveBalanceQuery.isError ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
          <span>Your balance could not be loaded: {(liveBalanceQuery.error as Error).message}</span>
          <button type="button" onClick={() => void liveBalanceQuery.refetch()} className="h-9 rounded-lg border border-rose-200 bg-white px-3 font-medium hover:bg-rose-100">
            Try again
          </button>
        </div>
      ) : (
        <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy={liveBalanceQuery.isLoading}>
          {[
            { label: 'Credits', value: liveBal && `₹${(liveBal.creditsInrPaise / 100).toFixed(2)}`, note: 'For running paid agents' },
            { label: 'Test ADA (₳)', value: liveBal && `${(liveBal.adaLovelace / 1_000_000).toFixed(2)} ADA`, note: 'Practice money for Cardano payments' },
            {
              label: 'On hold',
              value: liveBal && `₹${(liveBal.heldInrPaise / 100).toFixed(2)}`,
              note: liveBal ? `and ${(liveBal.heldAdaLovelace / 1_000_000).toFixed(2)} ADA, for runs in progress` : 'For runs in progress',
            },
            {
              label: 'Owed to you',
              value: liveBal && `₹${(liveBal.devPayableInrPaise / 100).toFixed(2)}`,
              note: liveBal ? `and ${(liveBal.devPayableAdaLovelace / 1_000_000).toFixed(2)} ADA, from your agents` : 'From your agents',
            },
          ].map((t) => (
            <div key={t.label} className="rounded-2xl border border-line bg-white p-5 shadow-card">
              <dt className="text-sm text-ink-soft">{t.label}</dt>
              <dd className="mt-1.5 font-brand text-2xl font-bold tabular-nums text-ink">{t.value ?? '—'}</dd>
              <dd className="mt-1 text-xs text-ink-soft">{t.note}</dd>
            </div>
          ))}
        </dl>
      )}

      {activeTab === 'balance' && (
        <>
          <MoneyExplained adaInrRate={topUpQuery.data?.adaInrRate ?? null} />

          <AddCreditsCard />

          <PaymentGuideAndGlossary />
        </>
      )}

      {activeTab === 'transactions' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <h2 className="font-brand text-base font-semibold text-ink">Your ledger entries</h2>
            <p className="mt-0.5 text-xs text-ink-soft">
              Real double-entry ledger entries recorded for your account in integer paise / lovelace.
            </p>
            {liveTxQuery.isError ? (
              <p role="alert" className="mt-4 text-sm text-danger">Your ledger entries could not be loaded: {(liveTxQuery.error as Error).message}</p>
            ) : liveTxQuery.isLoading ? (
              <p className="mt-4 text-xs text-ink-soft">Loading ledger transactions...</p>
            ) : (liveTxQuery.data?.transactions.length ?? 0) === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-line p-6 text-center text-xs text-ink-soft">
                No ledger entries recorded yet.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-xl border border-line">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-line bg-mist text-xs uppercase text-ink-soft">
                    <tr>
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2">Currency</th>
                      <th className="px-3 py-2">Amount (minor)</th>
                      <th className="px-3 py-2">Description</th>
                      <th className="px-3 py-2">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {liveTxQuery.data?.transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-3 py-2 font-semibold text-ink">{tx.tx_type}</td>
                        <td className="px-3 py-2 font-mono text-ink-soft">{tx.currency}</td>
                        <td className="px-3 py-2 font-mono font-semibold text-ink tabular-nums">
                          {tx.amount_minor}
                        </td>
                        <td className="px-3 py-2 text-ink-soft">{tx.description ?? '—'}</td>
                        <td className="px-3 py-2 font-mono text-xs text-ink-soft">
                          {new Date(tx.created_at).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'subscriptions' && (
        <div className="rounded-2xl border border-line bg-white p-6 shadow-card">
          <h2 className="font-brand text-base font-semibold text-ink">Subscriptions &amp; Entitlements</h2>
          {subsQuery.isLoading ? (
            <p className="mt-4 text-xs text-ink-soft">Loading plans &amp; entitlements...</p>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-line bg-mist/40 p-4">
                <p className="text-xs font-semibold text-ink">Active Subscriptions</p>
                <p className="mt-2 font-mono text-xl font-bold text-ink">
                  {subsQuery.data?.subscriptions.length ?? '—'}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-mist/40 p-4">
                <p className="text-xs font-semibold text-ink">Active Entitlements</p>
                <p className="mt-2 font-mono text-xl font-bold text-ink">
                  {subsQuery.data?.entitlements.length ?? '—'}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'cardano' && (
        <div className="space-y-5">
          {cardanoStatusQuery.data?.platformAddress && (
            <ReceivingAddress address={cardanoStatusQuery.data.platformAddress} network={cardanoStatusQuery.data.network} />
          )}
          <div className="grid gap-4 lg:grid-cols-2">
            <LinkWalletCard network={cardanoStatusQuery.data?.network ?? 'preprod'} />

            <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
              <h2 className="font-brand text-base font-semibold text-ink">Plan an ADA deposit</h2>
              <p className="mt-1 text-xs text-ink-soft">
                Records how much test ADA you mean to send to the address above. Your balance here does not go up by itself
                yet; to pay for a run with ADA, choose Cardano when you press Run.
              </p>
              <div className="mt-4 flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={depositAda}
                  onChange={(e) => setDepositAda(e.target.value)}
                  className="h-9 w-28 rounded-xl border border-line bg-white px-3 font-mono text-xs text-ink outline-none focus:border-forge"
                  aria-label="Deposit amount in ADA"
                />
                <button
                  type="button"
                  disabled={depositMutation.isPending || !cardanoStatusQuery.data?.platformAddress}
                  onClick={() => {
                    const lovelace = Math.round(Number(depositAda) * 1_000_000)
                    if (!Number.isSafeInteger(lovelace) || lovelace < 1_000_000) {
                      setToast('The smallest amount is 1 ADA.')
                      return
                    }
                    depositMutation.mutate(lovelace)
                  }}
                  className="h-9 rounded-xl bg-forge px-4 text-xs font-semibold text-on-primary hover:bg-forge-deep disabled:opacity-50 cursor-pointer"
                >
                  Save the plan
                </button>
              </div>
              {cardanoStatusQuery.data && !cardanoStatusQuery.data.platformAddress && (
                <p className="mt-3 rounded-xl bg-wait-soft px-3 py-2 text-xs text-wait">
                  Deposits are off: this server has no platform address yet (PLATFORM_CARDANO_ADDRESS).
                </p>
              )}
            </div>
          </div>

        </div>
      )}

      {activeTab === 'receipts' && (
        <div className="rounded-2xl border border-line bg-white p-6 shadow-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-brand text-base font-semibold text-ink">Verify Ed25519 Usage Receipt</h2>
              <p className="mt-0.5 text-xs text-ink-soft">
                Public key JWKS is published at{' '}
                <code className="rounded bg-mist px-1.5 py-0.5 font-mono text-xs text-forge-deep">
                  /.well-known/agentforge-receipts.json
                </code>
                .
              </p>
            </div>
          </div>
          <textarea
            rows={4}
            value={receiptPayload}
            onChange={(e) => setReceiptPayload(e.target.value)}
            placeholder='{"receiptId":"rcpt_...","amountLovelace":2000000,...}'
            className="w-full rounded-xl border border-line bg-mist/30 p-3 font-mono text-xs text-ink outline-none focus:border-forge"
          />
          <input
            type="text"
            value={receiptSig}
            onChange={(e) => setReceiptSig(e.target.value)}
            placeholder="Base64 Ed25519 signature"
            className="h-9 w-full rounded-xl border border-line bg-mist/30 px-3 font-mono text-xs text-ink outline-none focus:border-forge"
          />
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={verifyReceiptMutation.isPending || !receiptPayload.trim() || !receiptSig.trim()}
              onClick={() => verifyReceiptMutation.mutate()}
              className="h-9 rounded-xl bg-forge px-4 text-xs font-semibold text-on-primary hover:bg-forge-deep disabled:opacity-50 cursor-pointer"
            >
              Verify signature
            </button>
            {receiptResult !== null && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  receiptResult
                    ? 'bg-green-100 text-green-800'
                    : 'bg-red-100 text-red-700'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {receiptResult ? 'Valid Ed25519 signature' : 'Invalid signature'}
              </span>
            )}
          </div>
        </div>
      )}
    </DeveloperLayout>
  )
}
