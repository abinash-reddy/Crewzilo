import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Bot, Cpu, Database, ListOrdered, MonitorSmartphone, ServerCog, Sparkles, type LucideIcon } from 'lucide-react'
import { PlaybackBar } from '@/components/landing/motionKit'
import { useLoopStep } from '@/components/landing/useLoopStep'

/*
 * One run, followed across the system. Every statement comes from
 * docs/EXECUTION_ENGINE.md and the code it describes. The seven stations are
 * the real processes and stores; the nine beats are the order a run visits
 * them, out and back.
 */

interface Station {
  icon: LucideIcon
  name: string
  tech: string
}

const STATIONS: Station[] = [
  { icon: MonitorSmartphone, name: 'Browser', tech: 'React' },
  { icon: ServerCog, name: 'API', tech: 'Express' },
  { icon: Database, name: 'Database', tech: 'PostgreSQL' },
  { icon: ListOrdered, name: 'Queue', tech: 'Redis' },
  { icon: Cpu, name: 'Worker', tech: 'Node' },
  { icon: Bot, name: 'Engine', tech: 'FastAPI' },
  { icon: Sparkles, name: 'Model', tech: 'Provider' },
]

type RunState = 'not created' | 'queued' | 'pending' | 'running' | 'completed'

interface Beat {
  station: number
  /** Extra station lit on the way back (events land in the database). */
  also?: number
  returning?: boolean
  short: string
  title: string
  body: string
  state: RunState
  source?: string
}

const BEATS: Beat[] = [
  {
    station: 0,
    short: 'Run',
    title: 'You press Run',
    body: 'The app sends your input to the API. It does not wait for the answer: it will follow the run as a stream.',
    state: 'not created',
    source: 'src/features/executions/api/executionsApi.ts',
  },
  {
    station: 1,
    short: 'Check',
    title: 'The API checks the request',
    body: 'It signs you in, validates the input, finds the agent and the exact version it will run, and applies workspace roles, quotas and idempotency. It never runs the agent itself.',
    state: 'queued',
    source: 'backend/src/modules/executions/',
  },
  {
    station: 2,
    short: 'Save',
    title: 'The run is saved first',
    body: 'A row with the status "queued" is committed before anything else happens. From here on the database is the source of truth.',
    state: 'queued',
  },
  {
    station: 3,
    short: 'Queue',
    title: 'Only its ID is queued',
    body: 'Redis carries the run’s ID and cancel signals, nothing more. Losing a message can delay a run but cannot lose one.',
    state: 'queued',
  },
  {
    station: 4,
    short: 'Claim',
    title: 'A worker claims it',
    body: 'One atomic update claims the run, so a duplicate delivery claims nothing. The worker keeps a lease alive with a heartbeat, and a reaper recovers runs from workers that died.',
    state: 'pending',
    source: 'backend/src/worker.ts',
  },
  {
    station: 5,
    short: 'Execute',
    title: 'The engine runs the agent',
    body: 'It validates the payload again and starts the agent loop. The engine has no database access, accepts only calls that carry the internal token, and never executes user code.',
    state: 'running',
    source: 'ai-engine/app/execution/runner.py',
  },
  {
    station: 6,
    short: 'Think',
    title: 'The model answers, tools run',
    body: 'The model is called through one adapter contract. When it asks for a tool the agent was granted, the engine runs the tool and calls the model again.',
    state: 'running',
    source: 'ai-engine/app/providers/',
  },
  {
    station: 4,
    also: 2,
    returning: true,
    short: 'Record',
    title: 'Every event is stored as it happens',
    body: 'Steps, log lines and model calls stream back in order. The worker writes each one once, even if it is replayed.',
    state: 'running',
  },
  {
    station: 0,
    returning: true,
    short: 'Result',
    title: 'You watch it finish',
    body: 'The page follows the run over a server-sent event stream and shows every step with its duration. A run ends in exactly one final state.',
    state: 'completed',
  },
]

const STATES: RunState[] = ['queued', 'pending', 'running', 'completed']

function StationButton({
  station,
  lit,
  active,
  returning,
  onSelect,
}: {
  station: Station
  lit: boolean
  active: boolean
  returning: boolean
  onSelect: () => void
}) {
  const Icon = station.icon
  const hot = returning ? 'var(--live)' : 'var(--gold-deep)'
  return (
    <button
      type="button"
      onClick={onSelect}
      className="group relative flex w-full flex-col items-center gap-2 rounded-2xl px-1 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forge"
    >
      <span className="relative flex h-14 w-14 items-center justify-center">
        {active && <span aria-hidden className="animate-ring absolute inset-0 rounded-2xl border-2 motion-reduce:hidden" style={{ borderColor: hot }} />}
        <span
          className={`relative flex h-14 w-14 items-center justify-center rounded-2xl border-2 bg-white transition-[border-color,box-shadow,color] duration-300 ${
            active ? 'shadow-lift' : 'group-hover:border-ink-soft'
          }`}
          style={{ borderColor: active || lit ? hot : 'var(--border)', color: active || lit ? 'var(--ink)' : 'var(--text-3)' }}
        >
          <Icon className="h-6 w-6" aria-hidden />
        </span>
      </span>
      <span className="text-center">
        <span className={`block text-[0.9rem] font-semibold ${active ? 'text-ink' : 'text-ink-soft'}`}>{station.name}</span>
        <span className="type-code block text-text-3">{station.tech}</span>
      </span>
    </button>
  )
}

export function SystemPipeline() {
  const [paused, setPaused] = useState(false)
  const { ref, step, setStep, reduceMotion } = useLoopStep<HTMLDivElement>(BEATS.length, 3600, { paused, restAt: 5 })
  const beat = BEATS[step]
  const last = STATIONS.length - 1
  // Outbound: gold fills from the browser to the current station.
  // Returning: the signal colour comes back from the model.
  const fillFrom = beat.returning ? beat.station / last : 0
  const fillTo = beat.returning ? 1 : beat.station / last
  const select = (i: number) => {
    setStep(i)
    setPaused(true)
  }
  const firstBeatFor = (stationIndex: number) => BEATS.findIndex((b) => b.station === stationIndex)

  return (
    <div ref={ref}>
      {/* Desktop: the stations in a row, the run travelling along them. */}
      <div className="hidden lg:block">
        <div className="relative">
          <div aria-hidden className="absolute left-[7.14%] right-[7.14%] top-[36px] h-[3px] rounded-full bg-line">
            <motion.div
              className="absolute inset-y-0 rounded-full"
              style={{ background: beat.returning ? 'var(--live)' : 'var(--gold)' }}
              animate={{ left: `${fillFrom * 100}%`, right: `${(1 - fillTo) * 100}%` }}
              transition={{ duration: reduceMotion ? 0 : 0.8, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          <ol className="relative grid grid-cols-7">
            {STATIONS.map((station, i) => (
              <li key={station.name}>
                <StationButton
                  station={station}
                  active={i === beat.station}
                  lit={beat.returning ? i >= beat.station || i === beat.also : i <= beat.station}
                  returning={Boolean(beat.returning)}
                  onSelect={() => select(firstBeatFor(i))}
                />
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Mobile: the same beats as a list. */}
      <ol className="grid gap-2 lg:hidden">
        {BEATS.map((b, i) => {
          const station = STATIONS[b.station]
          const Icon = station.icon
          const active = i === step
          return (
            <li key={b.title}>
              <button
                type="button"
                onClick={() => select(i)}
                aria-current={active ? 'step' : undefined}
                className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forge ${
                  active ? 'border-ink bg-white shadow-card' : 'border-line bg-white/60'
                }`}
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 bg-white"
                  style={{ borderColor: active ? (b.returning ? 'var(--live)' : 'var(--gold-deep)') : 'var(--border)' }}
                >
                  <Icon className="h-5 w-5 text-ink" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-[0.95rem] font-semibold text-ink">{b.title}</span>
                  <span className="type-code block text-text-3">
                    {station.name} · {station.tech}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      {/* What is happening at this beat. */}
      <div className="mt-8 grid gap-6 rounded-[28px] border border-line bg-white p-6 shadow-card sm:p-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-10">
        <div aria-live="polite" className="min-h-[11.5rem]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            >
              <p className="type-code text-text-3">
                Step {step + 1} of {BEATS.length}
                {beat.returning ? ' · on the way back' : ''}
              </p>
              <h3 className="type-title mt-2 text-ink">{beat.title}</h3>
              <p className="mt-3 max-w-[60ch] text-[1rem] leading-relaxed text-ink-soft">{beat.body}</p>
              {beat.source && (
                <p className="type-code mt-4 inline-block rounded-lg bg-mist px-2.5 py-1.5 text-ink-soft">{beat.source}</p>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="border-t border-line pt-6 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
          <p className="text-[0.9rem] font-semibold text-ink">Status of the run</p>
          <ol className="mt-3 grid gap-1.5">
            {STATES.map((s) => {
              const current = beat.state === s
              const passed = STATES.indexOf(beat.state as RunState) > STATES.indexOf(s)
              return (
                <li
                  key={s}
                  className={`type-code flex items-center gap-2.5 rounded-lg px-3 py-2 !text-[0.85rem] transition-colors duration-300 ${
                    current ? 'bg-ink text-white' : passed ? 'text-ink-soft' : 'text-text-3'
                  }`}
                >
                  <span
                    aria-hidden
                    className={`h-2 w-2 rounded-full ${current ? 'bg-signal' : passed ? 'bg-ink-soft' : 'border border-text-3'}`}
                  />
                  {s}
                  {current && <span className="sr-only"> (current)</span>}
                </li>
              )
            })}
          </ol>
          <p className="mt-3 text-[13px] leading-relaxed text-text-3">
            A run can also end as failed, cancelled or timed out. Whichever it is, it never leaves that state.
          </p>
        </div>
      </div>

      <div className="mt-2 flex justify-center [&>div]:max-w-full">
        <PlaybackBar
          label="Run journey"
          scenes={BEATS.map((b) => b.short)}
          step={step}
          onSelect={select}
          paused={paused || reduceMotion}
          onTogglePause={() => setPaused((p) => !p)}
        />
      </div>
    </div>
  )
}
