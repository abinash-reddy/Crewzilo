import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowDown, Workflow } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store/useAuthStore'
import { brand } from '@/config/brand'
import { AgentStage } from '@/components/illustrations/AgentStage'
import { EASE_OUT } from '@/components/motion/ease'
import { KineticHeadline } from '@/components/motion/Reveal'

/** Splits "Your business. Powered by AI agents." into its two sentences. */
function taglineLines(tagline: string): string[] {
  const parts = tagline.match(/[^.]+\.?/g)?.map((p) => p.trim()).filter(Boolean)
  return parts && parts.length > 0 ? parts : [tagline]
}

/** The model providers the engine has adapters for, and the payment network. */
const WORKS_WITH = ['OpenAI', 'Anthropic', 'Google Gemini', 'Groq', 'NVIDIA', 'Cardano preprod']

export function Hero() {
  const user = useAuthStore((s) => s.user)
  const reduceMotion = useReducedMotion()
  const lines = taglineLines(brand.tagline)

  // One short entrance: the headline rises word by word while the copy and the
  // picture settle beside it. Everything is readable within half a second.
  const reveal = (delay: number) =>
    reduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: { delay, duration: 0.5, ease: EASE_OUT },
        }

  return (
    <section aria-labelledby="hero-title" className="stage relative -mt-16 overflow-hidden pt-16">
      <div
        aria-hidden
        className="grid-lines grid-lines-fade pointer-events-none absolute inset-0"
      />
      <div aria-hidden className="pointer-events-none absolute -left-40 top-10 h-[660px] w-[660px] -translate-x-[120px] -translate-y-[120px] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--signal)_8%,transparent),transparent)]" />

      <div className="relative mx-auto max-w-7xl px-5 pb-10 pt-14 sm:px-8 sm:pt-20 lg:pt-24">
        <h1 id="hero-title" aria-label={brand.tagline} className="type-hero max-w-[16ch] text-white lg:max-w-none">
          <KineticHeadline lines={lines} gold />
        </h1>

        <div className="mt-10 grid grid-cols-1 items-start gap-x-16 gap-y-16 lg:mt-4 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1fr)]">
          <div className="max-w-xl lg:pb-10 lg:pt-16">
            <motion.p {...reveal(0.22)} className="type-lede text-white/70">
              Discover, connect and run AI agents that take repetitive work off your team. Every run is logged step by
              step, and anything that matters waits for your approval.
            </motion.p>
            <motion.div {...reveal(0.28)} className="mt-9 flex flex-wrap items-center gap-3">
              <Link to={user ? '/dev/agents/new' : '/auth/signup'} className="btn-gold px-7 py-3.5 text-[1rem]">
                Start building
              </Link>
              <Link
                to="/marketplace"
                className="inline-flex items-center justify-center rounded-full border border-white/20 px-7 py-3.5 text-[1rem] font-semibold text-white hover:border-white/60 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Explore agents
              </Link>
            </motion.div>
            <motion.div {...reveal(0.34)} className="mt-7">
              <Link
                to="/how-it-works"
                className="group inline-flex items-center gap-2.5 text-[0.98rem] font-medium text-white/75 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 text-gold group-hover:border-gold">
                  <Workflow className="h-4 w-4" aria-hidden />
                </span>
                <span className="link-draw">See how a run works, from request to receipt</span>
              </Link>
            </motion.div>
          </div>

          <motion.figure
            className="m-0 pb-12"
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.6, ease: EASE_OUT }}
          >
            <AgentStage />
            <figcaption className="sr-only">
              Illustration: the execution engine hands a run to each agent in turn. The agent calls a model, uses a tool
              and returns its result, and the run ends with a signed receipt.
            </figcaption>
          </motion.figure>
        </div>
      </div>

      <div className="relative border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-3 px-5 py-5 sm:px-8">
          <p className="text-[13px] text-white/50">Runs on</p>
          <ul className="flex flex-wrap items-center gap-x-7 gap-y-2">
            {WORKS_WITH.map((name) => (
              <li key={name} className="font-brand text-[0.98rem] font-semibold tracking-[-0.02em] text-white/70">
                {name}
              </li>
            ))}
          </ul>
          <a
            href="#work"
            className="ml-auto hidden items-center gap-2 text-[13px] font-medium text-white/60 hover:text-white sm:inline-flex"
          >
            See finished work <ArrowDown className="h-3.5 w-3.5 animate-float [animation-duration:2.4s] [animation-iteration-count:3]" aria-hidden />
          </a>
        </div>
      </div>
    </section>
  )
}
