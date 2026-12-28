import { ReceivingAddress } from '@/features/wallet/components/ReceivingAddress'
import { PageHero } from '@/components/ui/PageHero'
import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileCheck2,
  KeyRound,
  Layers,
  Lock,
  RefreshCw,
  Zap,
} from 'lucide-react'
import { DeveloperLayout } from '@/components/developer/DeveloperLayout'
import { authorizedRequest } from '@/features/auth/api/authorizedRequest'
import { useAuthStore } from '@/features/auth/store/useAuthStore'
import { walletApi } from '@/features/wallet/api/walletApi'

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ??
  'http://localhost:4000/api/v1'
const ROOT_BASE = API_BASE.replace(/\/api\/v1$/, '')

interface C402Accept {
  scheme: string
  network: string
  maxAmountRequired: string
  payTo: string
  resource: string
  nonce: string
  expiresAt: string
}

const STEPS = [
  { num: 1, title: 'You ask for a run', desc: 'The agent has a price', icon: Zap, color: 'bg-mist text-forge' },
  { num: 2, title: 'The server asks for payment', desc: 'Amount and a one-time code (HTTP 402)', icon: Lock, color: 'bg-[#FFFBEB] text-[#B45309]' },
  { num: 3, title: 'You pay', desc: 'The payment ID proves it', icon: KeyRound, color: 'bg-[#F0FDFA] text-[#0F766E]' },
  { num: 4, title: 'You get a receipt', desc: 'Signed, so nobody can alter it', icon: FileCheck2, color: 'bg-[#F5F3FF] text-[#6D28D9]' },
  { num: 5, title: 'It is written down', desc: 'Both sides of the payment are kept', icon: Layers, color: 'bg-[#F0F9FF] text-[#0369A1]' },
]

function randomHex64() {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export function C402ProtocolPortalPage() {
  const reduceMotion = useReducedMotion()
  const [resource, setResource] = useState('/api/v1/executions')
  const [amountAda, setAmountAda] = useState('2')
  const [challenge, setChallenge] = useState<C402Accept | null>(null)
  const [txHash, setTxHash] = useState('')
  const [receipt, setReceipt] = useState<{
    payload: Record<string, unknown>
    signatureB64: string
    keyId: string
  } | null>(null)
  const [verified, setVerified] = useState<boolean | null>(null)
  const [activeStep, setActiveStep] = useState<number>(1)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const statusQuery = useQuery({
    queryKey: ['c402-portal-cardano-status'],
    queryFn: () => walletApi.getCardanoStatus(),
    retry: false,
  })

  // With a platform address the server looks every payment up on the chain.
  const hasAddress = Boolean(statusQuery.data?.platformAddress)
  const canPractise = statusQuery.data ? (statusQuery.data.simulationAllowed ?? !hasAddress) : false
  const [realPayment, setRealPayment] = useState(false)
  const onChain = hasAddress && (realPayment || !canPractise)

  const txQuery = useQuery({
    queryKey: ['c402-portal-transactions'],
    queryFn: () =>
      authorizedRequest<{
        transactions: Array<{
          id: string
          tx_type: string
          currency: string
          amount_minor: string
          description: string | null
          reference_id: string | null
          created_at: string
        }>
      }>('/transactions'),
    retry: false,
  })

  const jwksQuery = useQuery({
    queryKey: ['c402-portal-jwks'],
    queryFn: async () => {
      const res = await fetch(`${ROOT_BASE}/.well-known/agentforge-receipts.json`)
      return (await res.json()) as { keys: Array<{ kid: string; alg: string; crv?: string }> }
    },
  })

  const challengeMutation = useMutation({
    mutationFn: async () => {
      setErrorMsg(null)
      const lovelace = Math.round(Number(amountAda) * 1_000_000)
      if (!Number.isSafeInteger(lovelace) || lovelace < 1_000_000) {
        throw new Error('Minimum C402 charge is 1 ADA (1,000,000 lovelace).')
      }
      const token = useAuthStore.getState().accessToken || (await useAuthStore.getState().refreshAccessToken())
      const res = await fetch(`${API_BASE}/c402/challenge`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ resource, amountLovelace: lovelace }),
      })
      const json = (await res.json()) as { accepts?: C402Accept[]; error?: { message?: string } }
      if (res.status === 401) {
        throw new Error('Session expired — please sign in again.')
      }
      if (res.status === 403) {
        throw new Error('Your role cannot create a payment challenge. Ask an Owner.')
      }
      if (res.status !== 402 || !json.accepts?.[0]) {
        throw new Error(json.error?.message || `Expected HTTP 402, received ${res.status}.`)
      }
      return json.accepts[0]
    },
    onSuccess: (acc) => {
      setChallenge(acc)
      setTxHash(onChain ? '' : randomHex64())
      setReceipt(null)
      setVerified(null)
      setActiveStep(2)
    },
    onError: (err: Error) => setErrorMsg(err.message),
  })

  const settleMutation = useMutation({
    mutationFn: async () => {
      setErrorMsg(null)
      if (!challenge) throw new Error('Generate a 402 challenge first.')
      const res = await authorizedRequest<{
        receipt: Record<string, unknown>
        signatureB64: string
        keyId: string
      }>('/c402/settle', {
        method: 'POST',
        body: JSON.stringify({ nonce: challenge.nonce, txHash: txHash.trim(), ...(onChain ? {} : { simulate: true }) }),
      })
      return res
    },
    onSuccess: (res) => {
      setReceipt({ payload: res.receipt, signatureB64: res.signatureB64, keyId: res.keyId })
      setVerified(null)
      setActiveStep(4)
      void txQuery.refetch()
    },
    onError: (err: Error) => setErrorMsg(err.message),
  })

  const verifyMutation = useMutation({
    mutationFn: async () => {
      if (!receipt) throw new Error('Settle a challenge first.')
      return walletApi.verifyReceipt(receipt.payload, receipt.signatureB64)
    },
    onSuccess: (res) => {
      setVerified(res.valid)
      setActiveStep(5)
    },
    onError: (err: Error) => setErrorMsg(err.message),
  })

  return (
    <DeveloperLayout mobileTitle="C402 Protocol Portal" mobileSubtitle="x402 v2 on Cardano Preprod">
      <div className="space-y-6">
        <PageHero
          art="chain"
          title="Cardano payments"
          description="Try the whole pay-per-run flow: the server asks for payment, checks it and signs a receipt nobody can alter."
          badge={onChain ? `Checked on Cardano ${statusQuery.data?.network}` : 'Practice payment'}
        />

        {statusQuery.data?.platformAddress && (
          <ReceivingAddress address={statusQuery.data.platformAddress} network={statusQuery.data.network} />
        )}

        {statusQuery.data && (
          <div className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 shadow-card md:flex-row md:items-center md:justify-between">
            <p className="max-w-2xl text-sm leading-relaxed text-ink-soft">
              {onChain
                ? 'The server looks your payment up on Cardano and checks the amount, the one-time code and the confirmations before it signs a receipt.'
                : `The steps below run for real, but the payment is practice: no ADA moves and the signed receipt says “simulation”.${
                    hasAddress ? '' : ' This server has no Cardano address, so payments from a wallet are not possible.'
                  }`}
            </p>
            {hasAddress && canPractise && (
              <div role="group" aria-label="Kind of payment" className="flex shrink-0 rounded-xl bg-mist p-1">
                {[false, true].map((real) => (
                  <button
                    key={String(real)}
                    type="button"
                    aria-pressed={realPayment === real}
                    onClick={() => {
                      setRealPayment(real)
                      setTxHash(real || !challenge ? '' : randomHex64())
                    }}
                    className={`h-10 rounded-lg px-4 text-sm font-semibold cursor-pointer ${realPayment === real ? 'bg-white text-ink shadow-card' : 'text-ink-soft hover:text-ink'}`}
                  >
                    {real ? 'From my wallet' : 'Practice'}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div>
          {/* Animated 5-Step Flow */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
            {STEPS.map((s, idx) => {
              const Icon = s.icon
              const reached = activeStep >= s.num
              return (
                <div key={s.num} className="relative flex items-center">
                  <motion.div
                    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: reduceMotion ? 0 : idx * 0.06, duration: 0.35 }}
                    className={`w-full rounded-xl border p-3 transition-all ${
                      reached
                        ? 'border-forge/40 bg-white shadow-sm'
                        : 'border-line bg-white/70'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${s.color}`}>
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="font-mono text-xs font-bold text-ink-soft">0{s.num}</span>
                    </div>
                    <p className="mt-2 text-xs font-semibold text-ink">{s.title}</p>
                    <p className="mt-0.5 text-xs leading-snug text-ink-soft">{s.desc}</p>
                  </motion.div>
                  {idx < STEPS.length - 1 && (
                    <ArrowRight className="mx-1 hidden h-3.5 w-3.5 shrink-0 text-forge-bright/60 sm:block" />
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Interactive Protocol Sandbox */}
        <div className="grid gap-5 lg:grid-cols-3">
          {/* Step 1-2: 402 Challenge */}
          <div className="rounded-2xl border border-line bg-white p-5 shadow-card space-y-3">
            <h2 className="font-brand text-base font-semibold text-ink">1. Ask for a payment request</h2>
            <p className="text-xs text-ink-soft">
              The server answers “402 Payment Required” with the amount in lovelace and a code that works once, for five minutes.
            </p>
            <input
              type="text"
              value={resource}
              onChange={(e) => setResource(e.target.value)}
              className="h-9 w-full rounded-xl border border-line px-3 font-mono text-xs text-ink outline-none focus:border-forge"
              aria-label="Resource path"
            />
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                step={1}
                value={amountAda}
                onChange={(e) => setAmountAda(e.target.value)}
                className="h-9 w-24 rounded-xl border border-line px-3 font-mono text-xs text-ink outline-none focus:border-forge"
                aria-label="Amount in ADA"
              />
              <span className="text-xs font-semibold text-ink-soft">ADA</span>
              <button
                type="button"
                disabled={challengeMutation.isPending}
                onClick={() => challengeMutation.mutate()}
                className="ml-auto h-9 rounded-xl bg-forge px-4 text-xs font-semibold text-on-primary hover:bg-forge-deep disabled:opacity-50 cursor-pointer"
              >
                {challengeMutation.isPending ? 'Asking…' : 'Ask for payment request'}
              </button>
            </div>
            {challenge && (
              <pre className="max-h-40 overflow-auto rounded-xl bg-ink p-3 font-mono text-xs leading-relaxed text-white/85">
                {JSON.stringify(challenge, null, 2)}
              </pre>
            )}
          </div>

          {/* Step 3: Settle */}
          <div className="rounded-2xl border border-line bg-white p-5 shadow-card space-y-3">
            <h2 className="font-brand text-base font-semibold text-ink">2. Pay and hand in the payment ID</h2>
            <p className="text-xs text-ink-soft">
              {onChain
                ? 'Pay the address above from your wallet with the nonce as the transaction message, then paste the transaction hash. The server checks the amount, the nonce and the confirmations on chain.'
                : 'A sample hash stands in for the payment. The server still refuses a nonce or hash that was used before.'}
            </p>
            <input
              type="text"
              value={txHash}
              onChange={(e) => setTxHash(e.target.value)}
              placeholder="64-character hex Cardano tx hash"
              className="h-9 w-full rounded-xl border border-line px-3 font-mono text-xs text-ink outline-none focus:border-forge"
              aria-label="Cardano transaction hash"
            />
            <div className="flex items-center gap-2">
              {!onChain && (
              <button
                type="button"
                onClick={() => setTxHash(randomHex64())}
                className="h-9 rounded-xl border border-line px-3 text-xs font-semibold text-ink-soft hover:bg-bg cursor-pointer"
              >
                New sample
              </button>
              )}
              <button
                type="button"
                disabled={!challenge || !txHash.trim() || settleMutation.isPending}
                onClick={() => settleMutation.mutate()}
                className="ml-auto h-9 rounded-xl bg-forge px-4 text-xs font-semibold text-on-primary hover:bg-forge-deep disabled:opacity-50 cursor-pointer"
              >
                {settleMutation.isPending ? 'Checking…' : 'Check payment'}
              </button>
            </div>
            {receipt && (
              <pre className="max-h-40 overflow-auto rounded-xl bg-ink p-3 font-mono text-xs leading-relaxed text-[#A7F3D0]">
                {JSON.stringify(receipt.payload, null, 2)}
              </pre>
            )}
          </div>

          {/* Step 4: Verify Ed25519 Receipt */}
          <div className="rounded-2xl border border-line bg-white p-5 shadow-card space-y-3">
            <h2 className="font-brand text-base font-semibold text-ink">3. Check the receipt</h2>
            <p className="text-xs text-ink-soft">
              Every receipt is signed (Ed25519). Check the signature, then change one number and see the check fail.
            </p>
            <div className="rounded-xl border border-line bg-bg p-3 text-xs">
              <p className="font-semibold text-ink">The server’s signing key</p>
              <p className="mt-1 font-mono text-xs text-ink-soft">
                {jwksQuery.data?.keys?.[0]
                  ? `${jwksQuery.data.keys[0].kid} · ${jwksQuery.data.keys[0].alg} (${jwksQuery.data.keys[0].crv ?? 'Ed25519'})`
                  : 'Loading JWKS…'}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!receipt || verifyMutation.isPending}
                onClick={() => verifyMutation.mutate()}
                className="h-9 flex-1 rounded-xl bg-forge px-3 text-xs font-semibold text-on-primary hover:bg-forge-deep disabled:opacity-50 cursor-pointer"
              >
                {verifyMutation.isPending ? 'Verifying…' : 'Verify signature'}
              </button>
              <button
                type="button"
                disabled={!receipt}
                onClick={async () => {
                  if (!receipt) return
                  const tampered = { ...receipt.payload, amountLovelace: Number(receipt.payload.amountLovelace ?? 0) + 1 }
                  try {
                    const res = await walletApi.verifyReceipt(tampered, receipt.signatureB64)
                    setVerified(res.valid)
                  } catch {
                    setVerified(false)
                  }
                }}
                className="h-9 rounded-xl border border-[#B91C1C]/30 bg-[#FEE2E2] px-3 text-xs font-semibold text-[#B91C1C] hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                Change it and check
              </button>
            </div>
            {!receipt && (
              <p className="text-xs text-ink-soft">Finish step 2 first to get a receipt.</p>
            )}
            {verified !== null && (
              <div
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                  verified ? 'bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]' : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {verified ? 'The receipt is genuine' : 'The receipt was changed: check failed'}
              </div>
            )}
          </div>
        </div>

        {/* Live On-Chain & Ledger Transactions Table */}
        <div className="rounded-2xl border border-line bg-white p-6 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="inline-flex items-center gap-2 font-brand text-base font-semibold text-ink">
                <Cpu className="h-4 w-4 text-forge" />
                Your payment records
              </h2>
              <p className="mt-0.5 text-xs text-ink-soft">
                Each payment is kept in paise or lovelace, the smallest units, so nothing is rounded away.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void txQuery.refetch()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-xs font-semibold text-ink hover:bg-bg cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>

          {txQuery.isLoading ? (
            <p className="mt-4 text-xs text-ink-soft">Loading transactions…</p>
          ) : (txQuery.data?.transactions.length ?? 0) === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-line p-6 text-center text-xs text-ink-soft">
              No ledger transactions recorded for your account yet.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-line bg-bg text-xs uppercase text-ink-soft">
                  <tr>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Currency</th>
                    <th className="px-3 py-2">Amount (minor)</th>
                    <th className="px-3 py-2">Description</th>
                    <th className="px-3 py-2">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {txQuery.data?.transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-bg/50">
                      <td className="px-3 py-2 font-semibold text-ink">{tx.tx_type}</td>
                      <td className="px-3 py-2 font-mono text-ink-soft">{tx.currency}</td>
                      <td className="px-3 py-2 font-mono font-semibold text-ink tabular-nums">{tx.amount_minor}</td>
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
    </DeveloperLayout>
  )
}
