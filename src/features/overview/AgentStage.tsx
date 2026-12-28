import { useState, type FormEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Link, useNavigate } from 'react-router-dom'
import { Play } from 'lucide-react'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import { portraitOf } from '@/components/illustrations/agentPortraits'
import type { MarketplaceAgent } from '@/features/agents/api/agentsApi'
import { cn } from '@/lib/utils'

/**
 * The published agents standing in line. Choosing one brings it forward with
 * an example task that can be changed and sent straight away.
 */
export function AgentStage({ agents }: { agents: MarketplaceAgent[] }) {
  const navigate = useNavigate()
  const reduceMotion = useReducedMotion()
  const [chosenId, setChosenId] = useState(agents[0].id)
  const [typed, setTyped] = useState<Record<string, string>>({})
  const chosen = agents.find((a) => a.id === chosenId) ?? agents[0]
  const art = portraitOf(chosen)
  const task = typed[chosen.id] ?? chosen.starterPrompts?.[0] ?? ''
  const price = chosen.pricing.priceAda && chosen.pricing.priceAda > 0 ? `${chosen.pricing.priceAda} ADA per run` : 'Free to run'

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    navigate(`/app/run/${chosen.id}`, { state: { task } })
  }

  return (
    <div className="overflow-hidden rounded-3xl shadow-soft" style={{ background: `linear-gradient(140deg, color-mix(in srgb, ${art.color} 34%, white), color-mix(in srgb, ${art.color} 78%, white))`, transition: 'background 300ms' }}>
      <div className="grid lg:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.2fr)]">
        <div className="relative flex items-end justify-center px-6 pt-6 lg:min-h-[360px]">
          <div aria-hidden className="absolute bottom-6 h-8 w-52 rounded-[50%] bg-black/20 blur-xl" />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={chosen.id}
              initial={reduceMotion ? false : { opacity: 0, y: 26, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.97 }}
              transition={{ duration: 0.24 }}
            >
              <AgentPortrait agent={chosen} bare className="relative h-56 w-56 sm:h-64 sm:w-64 lg:h-[330px] lg:w-[330px]" />
            </motion.div>
          </AnimatePresence>
        </div>

        <form onSubmit={onSubmit} className="m-3 flex flex-col rounded-2xl bg-white p-5 shadow-card sm:p-6 lg:ml-0">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="font-brand text-2xl font-extrabold leading-tight text-ink">
              <Link to={`/agents/${chosen.id}`} className="hover:underline">{chosen.name}</Link>
            </h3>
            <span className="rounded-full px-3 py-1 text-sm font-bold" style={{ background: `color-mix(in srgb, ${art.color} 24%, white)`, color: art.ink }}>
              {price}
            </span>
          </div>
          <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-soft">{chosen.shortDescription}</p>
          <label className="mt-4 flex flex-1 flex-col text-sm font-semibold text-ink">
            Give it a task
            <textarea
              value={task}
              onChange={(e) => setTyped((t) => ({ ...t, [chosen.id]: e.target.value }))}
              rows={4}
              className="mt-1.5 w-full flex-1 resize-y rounded-xl border border-line bg-mist/60 p-3 text-sm font-normal leading-relaxed text-ink outline-none focus:border-ink focus:bg-white"
            />
          </label>
          <button
            type="submit"
            disabled={!task.trim()}
            className="btn-gold mt-4 inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-[0.95rem] font-bold disabled:opacity-50 sm:self-start cursor-pointer"
          >
            <Play className="h-4 w-4" aria-hidden /> Run {chosen.name}
          </button>
        </form>
      </div>

      <div role="group" aria-label="Choose an agent" className="flex gap-2 overflow-x-auto px-3 pb-3 pt-1">
        {agents.map((a) => {
          const active = a.id === chosen.id
          return (
            <button
              key={a.id}
              type="button"
              aria-pressed={active}
              onClick={() => setChosenId(a.id)}
              className={cn(
                'flex w-28 shrink-0 flex-col items-center rounded-2xl px-2 pb-2.5 pt-1 transition-[background,transform] duration-200 cursor-pointer lg:w-auto lg:min-w-[104px] lg:flex-1',
                active ? 'bg-white shadow-card' : 'bg-white/45 hover:-translate-y-1 hover:bg-white/75'
              )}
            >
              <AgentPortrait agent={a} bare className="h-20 w-20" />
              <span className="w-full truncate text-center text-sm font-bold text-ink">{a.name}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
