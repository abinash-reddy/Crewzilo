import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Check, Coins, Copy, FlaskConical, Loader2, ShieldCheck, Wallet, X } from 'lucide-react'
import { describeExecutionError, type RunPayment, type RunQuote } from '@/features/executions/api/executionsApi'
import { walletApi } from '@/features/wallet/api/walletApi'
import { AddCreditsCard } from '@/features/wallet/components/AddCreditsCard'
import { cn } from '@/lib/utils'

type Method = 'credits' | 'c402'

const rupees = (paise: number) => `₹${(paise / 100).toFixed(2)}`

function randomHex64(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line py-2.5 last:border-b-0">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink-soft">{label}</p>
        <p className="mt-0.5 break-all font-mono text-xs text-ink">{value}</p>
      </div>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(value).then(() => {
            setCopied(true)
            window.setTimeout(() => setCopied(false), 1500)
          })
        }}
        aria-label={`Copy ${label.toLowerCase()}`}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line text-ink-soft hover:border-ink hover:text-ink cursor-pointer"
      >
        {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      </button>
    </div>
  )
}

/**
 * Shown when the server answers a run with 402: the price and the two ways to
 * pay it. The dialog never decides anything itself; it only collects a payment
 * and hands it back, and the server checks it before the run starts.
 */
export function PayToRunDialog({
  quote,
  onPay,
  onClose,
}: {
  quote: RunQuote
  /** Starts the run with this payment; rejects with the server's error when it is refused. */
  onPay: (payment: RunPayment) => Promise<unknown>
  onClose: () => void
}) {
  const [method, setMethod] = useState<Method>(quote.methods.includes('credits') ? 'credits' : 'c402')
  const [error, setError] = useState<string | null>(null)
  const [txHash, setTxHash] = useState('')
  /** A settled receipt is kept so a second attempt reuses the payment instead of asking for another. */
  const [receiptId, setReceiptId] = useState<string | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  const balance = useQuery({ queryKey: ['wallet-live-balance'], queryFn: () => walletApi.getBalance(), retry: false })
  const cardano = useQuery({ queryKey: ['cardano-status'], queryFn: () => walletApi.getCardanoStatus(), staleTime: 60_000, retry: false })

  const credits = balance.data?.balance.creditsInrPaise ?? null
  const short = credits !== null && credits < quote.pricePaise
  const hasAddress = Boolean(cardano.data?.platformAddress)
  const canPractise = cardano.data ? (cardano.data.simulationAllowed ?? !hasAddress) : false
  const [realPayment, setRealPayment] = useState(false)
  const onChain = hasAddress && (realPayment || !canPractise)

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const payCredits = useMutation({
    mutationFn: () => onPay({ method: 'credits' }),
    onMutate: () => setError(null),
    onError: (err) => {
      setError(describeExecutionError(err, 'The run could not be started'))
      void balance.refetch()
    },
  })

  const challenge = useMutation({
    mutationFn: () => walletApi.createC402Challenge(quote.resource, quote.priceLovelace),
    onMutate: () => setError(null),
    onError: (err) => setError(describeExecutionError(err, 'The payment request could not be created')),
  })

  const payCardano = useMutation({
    mutationFn: async () => {
      let id = receiptId
      if (!id) {
        if (!challenge.data) throw new Error('Ask for a payment request first.')
        const hash = onChain ? txHash.trim() : randomHex64()
        if (!/^[0-9a-fA-F]{64}$/.test(hash)) throw new Error('A transaction hash is 64 letters and digits (0-9, a-f).')
        const settled = await walletApi.settleC402({ nonce: challenge.data.nonce, txHash: hash, agentId: quote.agentId, ...(onChain ? {} : { simulate: true }) })
        id = settled.receipt.receiptId
        setReceiptId(id)
      }
      return onPay({ method: 'c402', receiptId: id })
    },
    onMutate: () => setError(null),
    onError: (err) => setError(describeExecutionError(err, 'The payment could not be confirmed')),
  })

  const busy = payCredits.isPending || payCardano.isPending

  // Outside the page's own layer, or the top bar would cover it.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-stage/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pay-to-run-title"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-line bg-white shadow-lift sm:rounded-3xl">
        <header className="stage relative overflow-hidden rounded-t-3xl bg-stage px-6 pb-6 pt-5 text-white">
          <div aria-hidden className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-gold/25 blur-3xl" />
          <div className="flex items-start justify-between gap-4">
            <p className="text-sm font-semibold text-white/70">Pay for this run</p>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              disabled={busy}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-white/70 hover:border-white/50 hover:text-white disabled:opacity-40 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <h2 id="pay-to-run-title" className="mt-2 font-brand text-2xl font-extrabold leading-tight">
            {quote.agentName}
          </h2>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-brand text-4xl font-extrabold tabular-nums text-gold-bright">{quote.priceAda} ADA</span>
            <span className="text-sm text-white/70">
              or {rupees(quote.pricePaise)} in credits, per run
            </span>
          </p>
          <p className="mt-2 text-xs text-white/60">
            1 ADA is priced at ₹{quote.adaInrRate} on this server{quote.isTestnetRate ? ' (a fixed test rate, not a market price)' : ''}.
          </p>
        </header>

        <div className="p-5 sm:p-6">
          <div role="tablist" aria-label="How to pay" className="grid grid-cols-2 gap-2 rounded-2xl bg-mist p-1">
            {(
              [
                { id: 'credits', label: 'Credits', icon: Coins },
                { id: 'c402', label: 'Cardano', icon: Wallet },
              ] as const
            )
              .filter((t) => quote.methods.includes(t.id))
              .map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={method === t.id}
                  disabled={busy}
                  onClick={() => {
                    setMethod(t.id)
                    setError(null)
                  }}
                  className={cn(
                    'flex h-10 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer',
                    method === t.id ? 'bg-white text-ink shadow-card' : 'text-ink-soft hover:text-ink'
                  )}
                >
                  <t.icon className="h-4 w-4" aria-hidden /> {t.label}
                </button>
              ))}
          </div>

          {method === 'credits' ? (
            <div role="tabpanel" className="mt-5 space-y-4">
              <dl className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-line p-4">
                  <dt className="text-xs font-semibold text-ink-soft">Your credits</dt>
                  <dd className="mt-1 font-brand text-xl font-bold tabular-nums text-ink">
                    {balance.isLoading ? '…' : credits === null ? 'Unavailable' : rupees(credits)}
                  </dd>
                </div>
                <div className="rounded-2xl border border-gold/50 bg-gold-soft p-4">
                  <dt className="text-xs font-semibold text-gold-deep">This run</dt>
                  <dd className="mt-1 font-brand text-xl font-bold tabular-nums text-ink">{rupees(quote.pricePaise)}</dd>
                </div>
              </dl>
              {balance.isError && (
                <p role="alert" className="text-sm text-danger">
                  Your balance could not be loaded. You can still try to pay; the server checks it.
                </p>
              )}
              {short ? (
                <>
                  <p className="rounded-xl bg-wait-soft px-4 py-3 text-sm text-wait">
                    You need {rupees(quote.pricePaise - (credits ?? 0))} more to run this agent.
                  </p>
                  <AddCreditsCard />
                </>
              ) : (
                <p className="flex items-start gap-2 text-sm text-ink-soft">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-live" aria-hidden />
                  The price is put on hold now and charged only when the run finishes. If the run fails or you cancel
                  it, the hold is returned to your credits.
                </p>
              )}
              <button
                type="button"
                disabled={busy || short}
                onClick={() => payCredits.mutate()}
                className="btn-gold inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {payCredits.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                Pay {rupees(quote.pricePaise)} and run
              </button>
            </div>
          ) : (
            <div role="tabpanel" className="mt-5 space-y-4">
              {hasAddress && canPractise && !receiptId && (
                <fieldset className="grid gap-2 sm:grid-cols-2">
                  <legend className="mb-2 text-sm font-semibold text-ink">How do you want to pay?</legend>
                  {(
                    [
                      { real: false, title: 'Practice payment', text: 'No wallet needed. No ADA moves.' },
                      { real: true, title: 'From my wallet', text: 'Send test ADA and paste the payment ID.' },
                    ] as const
                  ).map((o) => (
                    <label
                      key={o.title}
                      className={cn(
                        'flex cursor-pointer items-start gap-2.5 rounded-2xl border-2 p-3 text-sm',
                        realPayment === o.real ? 'border-ink bg-mist/60' : 'border-line hover:border-ink-soft'
                      )}
                    >
                      <input
                        type="radio"
                        name="cardano-way"
                        className="mt-1 accent-ink"
                        checked={realPayment === o.real}
                        disabled={busy}
                        onChange={() => {
                          setRealPayment(o.real)
                          setError(null)
                        }}
                      />
                      <span>
                        <span className="block font-semibold text-ink">{o.title}</span>
                        <span className="block text-ink-soft">{o.text}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>
              )}
              {cardano.data && !onChain && (
                <p className="flex items-start gap-2 rounded-xl bg-wait-soft px-4 py-3 text-sm text-wait">
                  <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span>
                    A practice payment follows the same steps, but no ADA moves. It unlocks this run, its receipt says
                    “simulation”, and it never counts as earnings for the developer.
                  </span>
                </p>
              )}
              {!challenge.data ? (
                <>
                  <p className="text-sm text-ink-soft">
                    The server issues a one-time payment request for exactly {quote.priceAda} ADA. It expires after five
                    minutes and can pay for one run only.
                  </p>
                  <button
                    type="button"
                    disabled={challenge.isPending || cardano.isLoading}
                    onClick={() => challenge.mutate()}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink text-sm font-semibold text-white hover:bg-forge-deep disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  >
                    {challenge.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                    Get payment request
                  </button>
                </>
              ) : (
                <>
                  <div className="rounded-2xl border border-line px-4">
                    <CopyRow label="Amount" value={`${quote.priceAda} ADA (${challenge.data.maxAmountRequired} lovelace)`} />
                    <CopyRow label={onChain ? 'Send to' : 'Would be sent to'} value={challenge.data.payTo} />
                    <CopyRow label="Payment code" value={challenge.data.nonce} />
                  </div>
                  {onChain ? (
                    <>
                      <p className="text-sm text-ink-soft">
                        Send the amount from your Cardano wallet on {cardano.data?.network} and paste the payment code
                        into the transaction message. After {cardano.data?.minConfirmations} confirmations, paste the
                        transaction hash here.
                      </p>
                      <label className="block text-sm font-semibold text-ink">
                        Transaction hash
                        <input
                          value={txHash}
                          onChange={(e) => setTxHash(e.target.value)}
                          spellCheck={false}
                          placeholder="64 characters"
                          className="mt-1 h-11 w-full rounded-xl border border-line px-3 font-mono text-xs font-normal outline-none focus:border-ink"
                        />
                      </label>
                    </>
                  ) : null}
                  <button
                    type="button"
                    disabled={busy || (onChain && !receiptId && txHash.trim() === '')}
                    onClick={() => payCardano.mutate()}
                    className="btn-gold inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  >
                    {payCardano.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                    {receiptId ? 'Run with this payment' : onChain ? 'Check payment and run' : 'Make practice payment and run'}
                  </button>
                </>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="mt-4 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
