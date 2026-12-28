import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useQuery } from '@tanstack/react-query'
import {
  CircleDollarSign,
  Pause,
  PenLine,
  Play,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { marketplaceApi } from '@/features/agents/api/agentsApi'
import { publicConfigApi } from '@/features/payments/api/publicConfigApi'
import { usePaymentFlowStore } from '@/features/payments/store/usePaymentFlowStore'
import {
  MIN_ONCHAIN_LOVELACE,
  adaToLovelace,
  formatAda,
  formatLovelace,
  splitRun,
} from '@/features/payments/utils/runSplit'

/*
 * Side screen: how one paid run settles on Cardano (the C402 flow), and what
 * a run at a given price splits into. The network, mode and fee come from the
 * server (GET /config/public); prices come from published agents or from the
 * visitor. Nothing here is an estimate.
 */

interface FlowStep {
  icon: LucideIcon
  title: string
  body: string
  code: string
}

function flowSteps(network: string): FlowStep[] {
  return [
    {
      icon: Zap,
      title: 'You start a paid run',
      body: 'The app asks the API to run an agent that has a price.',
      code: 'POST /c402/challenge',
    },
    {
      icon: CircleDollarSign,
      title: 'The API answers 402 Payment Required',
      body: 'The reply names the exact price in lovelace, the address to pay and a single-use nonce that expires in 5 minutes.',
      code: '402 · scheme "exact"',
    },
    {
      icon: PenLine,
      title: 'Your wallet signs the payment',
      body: 'Your Cardano wallet builds and signs the transaction. Your keys never leave it.',
      code: `cardano:${network}`,
    },
    {
      icon: ShieldCheck,
      title: 'The API settles',
      body: 'It checks the nonce is yours, unused and unexpired, and refuses any transaction hash it has seen before.',
      code: 'POST /c402/settle',
    },
    {
      icon: ReceiptText,
      title: 'You get a signed receipt',
      body: 'An Ed25519-signed record of the amount, the transaction hash and the time. Anyone can verify it, and it pays for exactly one run of that agent.',
      code: 'POST /receipts/verify',
    },
  ]
}

const STEP_MS = 2800

function FlowRail({ network }: { network: string }) {
  const steps = flowSteps(network)
  const reduceMotion = useReducedMotion()
  const [step, setStep] = useState(0)
  const [paused, setPaused] = useState(false)
  const playing = !paused && !reduceMotion

  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => setStep((s) => (s + 1) % steps.length), STEP_MS)
    return () => window.clearInterval(id)
  }, [playing, steps.length])

  return (
    <section aria-labelledby="pay-steps-title">
      <div className="flex items-center justify-between gap-3">
        <h3 id="pay-steps-title" className="type-title !text-[1.05rem] text-white">
          One run, five steps
        </h3>
        {!reduceMotion && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 px-3 text-xs font-medium text-white/75 hover:border-white/40 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            {paused ? <Play className="h-3.5 w-3.5" aria-hidden /> : <Pause className="h-3.5 w-3.5" aria-hidden />}
            {paused ? 'Play' : 'Pause'}
          </button>
        )}
      </div>

      <ol className="relative mt-5">
        {/* rail, and the part of it the payment has travelled */}
        <span aria-hidden className="absolute bottom-6 left-[17px] top-6 w-px bg-white/12" />
        <motion.span
          aria-hidden
          className="absolute left-[17px] top-6 w-px origin-top bg-gold"
          style={{ height: 'calc(100% - 3rem)' }}
          animate={{ scaleY: step / (steps.length - 1) }}
          transition={{ duration: reduceMotion ? 0 : 0.7, ease: [0.16, 1, 0.3, 1] }}
        />
        {steps.map((s, i) => {
          const active = i === step
          const done = i < step
          const Icon = s.icon
          return (
            <li key={s.title} className="relative">
              <button
                type="button"
                onClick={() => {
                  setStep(i)
                  setPaused(true)
                }}
                aria-current={active ? 'step' : undefined}
                className="group flex w-full gap-4 rounded-2xl py-2.5 pr-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                <span className="relative flex h-9 w-9 shrink-0 items-center justify-center">
                  {active && !reduceMotion && <span aria-hidden className="animate-ring absolute inset-0 rounded-full border border-gold" />}
                  <span
                    className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition-colors duration-300 ${
                      active
                        ? 'border-gold bg-gold text-[#14110A]'
                        : done
                          ? 'border-gold/60 bg-stage-3 text-gold'
                          : 'border-white/15 bg-stage-2 text-white/45 group-hover:text-white/80'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                </span>
                <span className="min-w-0 flex-1 pt-1.5">
                  <span className={`block text-[0.95rem] font-semibold transition-colors duration-300 ${active ? 'text-white' : 'text-white/60'}`}>
                    <span className="sr-only">Step {i + 1}: </span>
                    {s.title}
                  </span>
                  <AnimatePresence initial={false}>
                    {active && (
                      <motion.span
                        className="block overflow-hidden"
                        initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={reduceMotion ? undefined : { height: 0, opacity: 0 }}
                        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <span className="mt-1 block text-[0.9rem] leading-relaxed text-white/70">{s.body}</span>
                        <span className="type-code mt-2 inline-block rounded-md border border-gold/30 bg-gold/10 px-2 py-1 text-gold">
                          {s.code}
                        </span>
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function SplitBar({ feePercent }: { feePercent: number }) {
  const reduceMotion = useReducedMotion()
  const fee = Math.min(100, Math.max(0, feePercent))
  return (
    <div className="flex h-3 w-full gap-[3px] overflow-hidden rounded-full" aria-hidden>
      <motion.span
        className="h-full rounded-full bg-gold"
        initial={reduceMotion ? false : { width: 0 }}
        animate={{ width: `${100 - fee}%` }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      />
      <span className="h-full flex-1 rounded-full bg-white/30" />
    </div>
  )
}

function RunCost({ feeBps, feePercent }: { feeBps: number; feePercent: number }) {
  const context = usePaymentFlowStore((s) => s.context)
  const selectId = useId()
  const inputId = useId()
  const paidAgents = useQuery({
    queryKey: ['marketplace', 'paid-agents-for-payment-flow'],
    queryFn: () => marketplaceApi.list({ pricing: 'paid', limit: 24, sort: 'popular' }),
  })

  const contextPrice = context?.priceAda && context.priceAda > 0 ? context.priceAda : null
  const options = (paidAgents.data?.items ?? [])
    .filter((a) => typeof a.pricing.priceAda === 'number' && a.pricing.priceAda > 0 && a.name !== context?.agentName)
    .map((a) => ({ id: a.id, name: a.name, priceAda: a.pricing.priceAda as number }))

  // 'auto' follows the best available real price until the visitor chooses.
  const [choice, setChoice] = useState('auto')
  const [custom, setCustom] = useState('')
  const resolved = choice !== 'auto' ? choice : contextPrice ? 'context' : options[0]?.id ?? 'custom'

  let lovelace: number | null = null
  if (resolved === 'context' && contextPrice) lovelace = adaToLovelace(String(contextPrice))
  else if (resolved === 'custom') lovelace = adaToLovelace(custom)
  else {
    const picked = options.find((o) => o.id === resolved)
    if (picked) lovelace = adaToLovelace(String(picked.priceAda))
  }
  const split = lovelace ? splitRun(lovelace, feeBps) : null
  const hasRealPrices = Boolean(contextPrice) || options.length > 0

  return (
    <section aria-labelledby="pay-cost-title" className="rounded-3xl border border-white/12 bg-stage-2 p-5">
      <h3 id="pay-cost-title" className="type-title !text-[1.05rem] text-white">
        What one run costs
      </h3>

      <div className="mt-4 grid gap-3">
        <div>
          <label htmlFor={selectId} className="text-[13px] font-medium text-white/65">
            Price per run
          </label>
          <select
            id={selectId}
            value={resolved}
            onChange={(e) => setChoice(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-xl border border-white/15 bg-stage px-3 text-[0.95rem] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            {contextPrice && context && (
              <option value="context">
                {context.agentName} · {contextPrice} ADA per run
              </option>
            )}
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} · {o.priceAda} ADA per run
              </option>
            ))}
            <option value="custom">Enter an amount</option>
          </select>
          {!paidAgents.isLoading && !hasRealPrices && (
            <p className="mt-2 text-[13px] leading-relaxed text-white/55">
              No paid agents are published yet, so there is no real price to show. Enter an amount to see how it would split.
            </p>
          )}
        </div>

        {resolved === 'custom' && (
          <div>
            <label htmlFor={inputId} className="text-[13px] font-medium text-white/65">
              Amount in ADA
            </label>
            <input
              id={inputId}
              inputMode="decimal"
              autoComplete="off"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="For example 2.5"
              className="type-code mt-1.5 h-11 w-full rounded-xl border border-white/15 bg-stage px-3 !text-[0.95rem] text-white placeholder:text-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            />
            {custom.trim() !== '' && !lovelace && (
              <p role="alert" className="mt-2 text-[13px] text-[#FCA5A5]">
                Enter a positive number with up to 6 decimal places.
              </p>
            )}
          </div>
        )}
      </div>

      {split ? (
        <motion.div key={split.lovelace} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="mt-5">
          <p className="text-[13px] text-white/60">You pay</p>
          <p className="mt-0.5 flex flex-wrap items-baseline gap-x-3">
            <span className="font-brand text-[2.1rem] font-extrabold leading-none tracking-[-0.03em] text-gold">
              {formatAda(split.lovelace)} ADA
            </span>
            <span className="type-code text-white/55">{formatLovelace(split.lovelace)} lovelace</span>
          </p>

          <div className="mt-5">
            <SplitBar feePercent={(split.platformFee / split.lovelace) * 100} />
          </div>
          <dl className="mt-4 grid gap-2.5 text-[0.92rem]">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="flex items-center gap-2 text-white/80">
                <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-gold" /> The agent's developer
              </dt>
              <dd className="type-code text-right text-white">
                {formatAda(split.developerShare)} ADA
                <span className="block text-white/45">{formatLovelace(split.developerShare)} lovelace</span>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="flex items-center gap-2 text-white/80">
                <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-white/30" /> Platform fee ({feePercent}%)
              </dt>
              <dd className="type-code text-right text-white">
                {formatAda(split.platformFee)} ADA
                <span className="block text-white/45">{formatLovelace(split.platformFee)} lovelace</span>
              </dd>
            </div>
          </dl>
          {split.lovelace < MIN_ONCHAIN_LOVELACE && (
            <p className="mt-4 rounded-xl border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-3 py-2 text-[13px] leading-relaxed text-[#FDE68A]">
              On-chain payments start at 1 ADA (1,000,000 lovelace). A smaller price cannot be settled through C402.
            </p>
          )}
        </motion.div>
      ) : (
        <p className="mt-5 text-[0.92rem] text-white/55">Pick a price to see what the payer sends and who receives it.</p>
      )}

      <p className="mt-5 border-t border-white/10 pt-4 text-[13px] leading-relaxed text-white/55">
        The fee is rounded down to a whole lovelace and the developer gets the rest, so the parts always add up. The
        ledger applies this split when a paid run finishes: for runs paid from credits, and for Cardano payments that
        were checked on chain. A failed or cancelled run is not charged, and a simulated payment never becomes
        earnings.
      </p>
    </section>
  )
}

function DrawerBody() {
  const config = useQuery({ queryKey: ['public-config'], queryFn: publicConfigApi.get, staleTime: 5 * 60_000 })

  if (config.isLoading) {
    return (
      <div role="status" aria-label="Loading payment settings" className="grid gap-4">
        {[84, 220, 260].map((h) => (
          <div key={h} className="animate-pulse rounded-3xl bg-white/[0.06]" style={{ height: h }} />
        ))}
      </div>
    )
  }

  if (config.isError || !config.data) {
    return (
      <div role="alert" className="rounded-3xl border border-white/12 bg-stage-2 p-5">
        <p className="font-semibold text-white">Payment settings are unavailable</p>
        <p className="mt-1.5 text-[0.92rem] leading-relaxed text-white/65">
          The API did not answer, so the network and the platform fee are unknown. Nothing is shown rather than a guess.
        </p>
        <button
          type="button"
          onClick={() => void config.refetch()}
          className="mt-4 inline-flex h-9 items-center gap-2 rounded-full border border-white/20 px-4 text-sm font-semibold text-white hover:border-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Try again
        </button>
      </div>
    )
  }

  const cfg = config.data
  const live = cfg.cardanoMode === 'live'
  return (
    <div className="grid gap-7">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-1 text-[12.5px] font-medium text-white/80">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-signal" />
          {cfg.networkLabel}
        </span>
        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 text-[12.5px] font-medium ${
            live ? 'border-signal/40 text-signal' : 'border-dashed border-[#FBBF24]/60 text-[#FDE68A]'
          }`}
          title={
            live
              ? 'A chain provider is configured on the server.'
              : 'No chain provider is configured on the server, so on-chain checks are simulated.'
          }
        >
          {live ? 'Chain provider connected' : 'Simulation: no chain provider configured'}
        </span>
      </div>

      <FlowRail network={cfg.cardanoNetwork} />
      <RunCost feeBps={cfg.platformFeeBps} feePercent={cfg.platformFeePercent} />
    </div>
  )
}

/** Mounted once in App; opened from anywhere through usePaymentFlowStore. */
export function PaymentFlowDrawer() {
  const open = usePaymentFlowStore((s) => s.open)
  const hide = usePaymentFlowStore((s) => s.hide)
  const reduceMotion = useReducedMotion()
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  // Escape closes; Tab stays inside; focus returns to where it was.
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        hide()
        return
      }
      if (e.key !== 'Tab' || !panelRef.current) return
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), select, input, [tabindex]:not([tabindex="-1"])'
      )
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
  }, [open, hide])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
          <motion.div
            className="absolute inset-0 bg-[#0B0C10]/60 backdrop-blur-[3px]"
            onClick={hide}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.25 }}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-flow-title"
            className="stage absolute inset-y-0 right-0 flex w-full max-w-[500px] flex-col border-l border-white/10 shadow-[-40px_0_80px_-30px_rgba(0,0,0,0.6)] [color-scheme:dark]"
            initial={reduceMotion ? { opacity: 0 } : { x: '100%' }}
            animate={reduceMotion ? { opacity: 1 } : { x: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 36 }}
          >
            <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold/[0.16] blur-[90px]" />
            <header className="relative flex items-start justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-7">
              <div>
                <h2 id="payment-flow-title" className="type-title text-white">
                  How a paid run settles
                </h2>
                <p className="mt-1.5 text-[0.92rem] leading-relaxed text-white/65">
                  Pay per run on Cardano through C402, the platform's profile of the HTTP 402 payment flow.
                </p>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={hide}
                aria-label="Close payment flow"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 text-white/80 hover:border-white/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                <X className="h-4.5 w-4.5" aria-hidden />
              </button>
            </header>

            <div className="relative min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-7">
              <DrawerBody />
            </div>

            <footer className="relative flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 px-5 py-4 text-[0.92rem] sm:px-7">
              <Link to="/app/wallet" onClick={hide} className="inline-flex items-center gap-1.5 font-semibold text-gold hover:text-gold-bright">
                Wallet and billing
              </Link>
              <Link to="/how-it-works" onClick={hide} className="inline-flex items-center gap-1.5 font-medium text-white/70 hover:text-white">
                How a run works
              </Link>
            </footer>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
