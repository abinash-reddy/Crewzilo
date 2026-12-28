import { useEffect } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Calculator, Coins, FileText, Globe, Braces, KeyRound, Search, ServerCog, ShieldCheck, Shuffle } from 'lucide-react'
import { AgentBot } from '@/components/illustrations/AgentBot'
import { FinalCta, SiteFooter } from '@/components/landing/SiteFooter'
import { SiteHeader } from '@/components/landing/SiteHeader'
import { Section, SectionHeading } from '@/components/landing/primitives'
import { EASE_OUT } from '@/components/motion/ease'
import { KineticHeadline, Reveal } from '@/components/motion/Reveal'
import { AgentLoopGraph } from '@/components/workflow/AgentLoopGraph'
import { ConceptMap } from '@/components/workflow/ConceptMap'
import { SystemPipeline } from '@/components/workflow/SystemPipeline'
import { pageTitle } from '@/config/brand'
import { usePaymentFlowStore } from '@/features/payments/store/usePaymentFlowStore'
import { AGENT_ACCENTS } from '@/lib/agentColors'

const CHAPTERS = [
  { href: '#system', label: 'Across the system', detail: 'Browser, API, queue, worker, engine' },
  { href: '#agent-loop', label: 'Inside the agent', detail: 'The model, the tools and the loop' },
  { href: '#concepts', label: 'In LangGraph terms', detail: 'Where each familiar idea lives' },
  { href: '#payment', label: 'The payment', detail: 'Pay per run on Cardano' },
]

/** The tools in ai-engine/app/tools/registry.py. An agent only gets the ones it was granted. */
const TOOLS = [
  { icon: Calculator, name: 'calculator', body: 'Arithmetic, evaluated safely. No code execution.' },
  { icon: Braces, name: 'json_transform', body: 'Pulls one value out of a JSON object by its path.' },
  { icon: Globe, name: 'http_request', body: 'Public GET or POST. Private and local addresses are blocked.' },
  { icon: FileText, name: 'file_reader', body: 'Reads text, CSV or transcript content that was passed in.' },
  { icon: Search, name: 'web_search', body: 'Web search, when a search provider key is configured on the engine.' },
]

const KEY_ORDER = [
  {
    icon: KeyRound,
    title: 'Your own key',
    body: 'If you saved a key for the provider, the run uses it. Keys are encrypted with AES-256-GCM and decrypted only by the worker, at the moment of dispatch.',
  },
  {
    icon: ServerCog,
    title: 'The server’s key',
    body: 'Otherwise the engine uses the key in its own environment. That key never leaves the engine.',
  },
  {
    icon: Shuffle,
    title: 'The fallback, in the open',
    body: 'If neither works and a fallback model is configured, the engine switches once and stays there. The switch is logged and shown on the run.',
  },
]

const GUARDRAILS = [
  'No user-supplied code is ever executed.',
  'An agent can only call the tools it was granted.',
  'Keys are redacted from everything a run emits.',
  'A timeout or broken stream is never retried, because it may already have been billed.',
]

const HERO_BOTS = Object.values(AGENT_ACCENTS).slice(0, 3)

export function HowItWorksPage() {
  const reduceMotion = useReducedMotion()
  const showPayment = usePaymentFlowStore((s) => s.show)

  useEffect(() => {
    document.title = pageTitle('How it works')
  }, [])

  return (
    <div className="brand-surface min-h-screen bg-white font-body text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink focus:shadow-soft"
      >
        Skip to content
      </a>
      <SiteHeader tone="stage" />
      <main id="main">
        {/* ------------------------------------------------------------ hero */}
        <section aria-labelledby="hiw-title" className="stage relative -mt-16 overflow-hidden pt-16">
          <div aria-hidden className="grid-lines pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_75%_at_75%_30%,black,transparent)]" />
          <div aria-hidden className="pointer-events-none absolute right-[-8%] top-[-20%] h-[520px] w-[520px] rounded-full bg-gold/[0.12] blur-[120px]" />
          <div className="relative mx-auto max-w-7xl px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-20">
            <h1 id="hiw-title" aria-label="From a request to a receipt." className="type-hero text-white">
              <KineticHeadline lines={['From a request', 'to a receipt.']} gold />
            </h1>
            <div className="mt-8 grid items-end gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
              <motion.p
                className="type-lede max-w-[56ch] text-white/70"
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5, duration: 0.8, ease: EASE_OUT }}
              >
                Follow one run through every part of the platform: the queue that holds it, the worker that claims it,
                the engine that loops a model with its tools, and the payment that settles on Cardano.
              </motion.p>
              <motion.div
                aria-hidden
                className="hidden justify-end gap-3 lg:flex"
                initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.65, duration: 0.9, ease: EASE_OUT }}
              >
                {HERO_BOTS.map((a, i) => (
                  <span key={a.slug} className="animate-float" style={{ animationDelay: `${i * -2.1}s` }}>
                    <AgentBot accent={a.bright} glow={a.border} state={i === 1 ? 'thinking' : 'idle'} seed={i + 2} className="h-20 w-20" />
                  </span>
                ))}
              </motion.div>
            </div>

            <nav aria-label="On this page" className="mt-14">
              <ol className="grid gap-px overflow-hidden rounded-[22px] border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
                {CHAPTERS.map((c, i) => (
                  <li key={c.href}>
                    <a
                      href={c.href}
                      className="group flex h-full items-start gap-4 bg-stage px-5 py-5 hover:bg-stage-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold"
                    >
                      <span className="font-brand text-[1.6rem] font-extrabold leading-none text-gold/50 group-hover:text-gold" aria-hidden>
                        {i + 1}
                      </span>
                      <span>
                        <span className="block text-[1rem] font-semibold text-white">{c.label}</span>
                        <span className="mt-0.5 block text-[0.88rem] text-white/55">{c.detail}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
        </section>

        {/* ---------------------------------------------------------- system */}
        <Section id="system" tone="mist" labelledBy="system-title">
          <SectionHeading
            id="system-title"
            title="One run, across seven parts"
            intro="The API never runs an agent and the engine never touches the database. Each part does one job, and the run is safe in PostgreSQL before any of them starts work."
          />
          <div className="mt-14">
            <SystemPipeline />
          </div>
        </Section>

        {/* ------------------------------------------------------ agent loop */}
        <Section id="agent-loop" tone="ink" labelledBy="loop-title">
          <SectionHeading
            id="loop-title"
            invert
            title="Inside the agent: a model in a loop"
            intro="An agent here is a language model that may ask for tools. The engine calls the model, runs the tool it asked for, hands back the result and calls it again, until the model answers in words."
          />
          <div className="mt-12">
            <AgentLoopGraph />
          </div>

          <div className="mt-16 grid gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <Reveal>
              <h3 className="type-title text-white">Tools an agent can be granted</h3>
              <ul className="mt-5 grid gap-px overflow-hidden rounded-[22px] border border-white/10 bg-white/10 sm:grid-cols-2">
                {TOOLS.map(({ icon: Icon, name, body }) => (
                  <li key={name} className="flex gap-3.5 bg-stage p-4 last:sm:col-span-2">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-signal/10 text-signal">
                      <Icon className="h-4.5 w-4.5" aria-hidden />
                    </span>
                    <span>
                      <span className="type-code block !text-[0.88rem] font-semibold text-white">{name}</span>
                      <span className="mt-0.5 block text-[0.9rem] leading-relaxed text-white/60">{body}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={0.1}>
              <h3 className="type-title text-white">What a run cannot do</h3>
              <ul className="mt-5 grid gap-3">
                {GUARDRAILS.map((g) => (
                  <li key={g} className="flex items-start gap-3 text-[0.98rem] leading-relaxed text-white/75">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden />
                    {g}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </Section>

        {/* -------------------------------------------------------- concepts */}
        <Section id="concepts" labelledBy="concepts-title">
          <SectionHeading
            id="concepts-title"
            title="If you know LangChain or LangGraph"
            intro="This project uses neither library. The engine implements the same tool-calling loop directly, in about 450 lines of Python, so every step, limit and log line is the platform’s own. Here is where each familiar idea lives."
          />
          <div className="mt-12">
            <ConceptMap />
          </div>
        </Section>

        {/* --------------------------------------------------------- routing */}
        <Section id="routing" tone="mist" labelledBy="routing-title">
          <SectionHeading
            id="routing-title"
            title="Which key pays for the model"
            intro="The model is chosen when you submit the run, and it is never swapped for another without telling you. The key is resolved in this order."
          />
          <ol className="mt-12 grid gap-4 lg:grid-cols-3">
            {KEY_ORDER.map(({ icon: Icon, title, body }, i) => (
              <Reveal as="li" key={title} delay={i * 0.08} className="relative rounded-[24px] border border-line bg-white p-7 shadow-card">
                <span className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-gold">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="font-brand text-[2.4rem] font-extrabold leading-none text-line" aria-hidden>
                    {i + 1}
                  </span>
                </span>
                <h3 className="type-title mt-6 !text-[1.25rem] text-ink">
                  <span className="sr-only">{i + 1}. </span>
                  {title}
                </h3>
                <p className="mt-2.5 text-[0.98rem] leading-relaxed text-ink-soft">{body}</p>
              </Reveal>
            ))}
          </ol>
          <Reveal className="mt-5 rounded-2xl border border-dashed border-ink-soft/40 px-6 py-4 text-[0.98rem] leading-relaxed text-ink-soft">
            If none of the three applies, the run is refused before it starts, with the reason: the provider is not
            configured, or its key was rejected.
          </Reveal>
        </Section>

        {/* --------------------------------------------------------- payment */}
        <Section id="payment" tone="ink" labelledBy="payment-title">
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <div>
              <SectionHeading
                id="payment-title"
                invert
                title="When a run has a price"
                intro="Paid agents are settled per run on Cardano. The API asks for the exact amount with an HTTP 402 reply, your wallet signs, and you get a signed receipt. See each step, and what a run at any price splits into."
              />
              <Reveal delay={0.1} className="mt-9">
                <button type="button" onClick={() => showPayment()} className="btn-gold px-7 py-3.5 text-[1rem]">
                  <Coins className="h-4.5 w-4.5" aria-hidden /> Open the payment flow
                </button>
              </Reveal>
            </div>
            <Reveal delay={0.15}>
              <ul className="grid gap-px overflow-hidden rounded-[24px] border border-white/10 bg-white/10">
                {[
                  { k: 'Priced in lovelace', v: 'Whole numbers only, so a payment and its split always add up.' },
                  { k: 'Signed in your wallet', v: 'The platform never holds or sees your keys.' },
                  { k: 'A receipt anyone can check', v: 'Ed25519-signed, with a public key published by the API.' },
                  { k: 'Test money for now', v: 'Payments run on a Cardano test network.' },
                ].map((row) => (
                  <li key={row.k} className="bg-stage px-6 py-5">
                    <p className="text-[1rem] font-semibold text-white">{row.k}</p>
                    <p className="mt-1 text-[0.92rem] leading-relaxed text-white/60">{row.v}</p>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </Section>

        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  )
}
