import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'motion/react'
import { MessageSquareText, ReceiptText } from 'lucide-react'
import { AGENT_ACCENTS } from '@/lib/agentColors'
import { AgentBot, type AgentBotState } from './AgentBot'

/*
 * Hero illustration: the engine at the centre hands a run to each agent in
 * turn. A pulse travels out, the agent thinks, uses a tool, and a pulse comes
 * back; after a full lap a gold pulse drops to the receipt. Scripted, and
 * labelled as an illustration where it is used.
 *
 * Geometry is a 100 x 100 square: SVG for the links, HTML for the agents so
 * their names stay real text.
 */
const CENTER = { x: 50, y: 50 }
const TOP = { x: 50, y: 6.5 }
const BOTTOM = { x: 50, y: 94 }

const AGENTS = Object.values(AGENT_ACCENTS).map((accent, i) => {
  const angle = (i * 60 * Math.PI) / 180
  return { ...accent, x: 50 + 39 * Math.cos(angle), y: 50 + 33 * Math.sin(angle) }
})

const PHASES = ['handing over the run', 'calling the model', 'using a tool', 'returning the result'] as const
const TICK_MS = 720

function botState(phase: number): AgentBotState {
  if (phase === 1) return 'thinking'
  if (phase === 2) return 'tool'
  if (phase === 3) return 'done'
  return 'idle'
}

/** A dot in the corner of a layer the size of the stage: moving the layer by a percentage moves the dot by that much of the stage, without any layout. */
function Pulse({ from, to, color }: { from: { x: number; y: number }; to: { x: number; y: number }; color: string }) {
  const at = (p: { x: number; y: number }) => `translate(${p.x}%, ${p.y}%)`
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute inset-0"
      initial={{ transform: at(from), opacity: 0 }}
      animate={{ transform: at(to), opacity: [0, 1, 1, 0] }}
      transition={{ duration: (TICK_MS / 1000) * 0.92, ease: [0.5, 0, 0.2, 1], opacity: { duration: (TICK_MS / 1000) * 0.92, times: [0, 0.12, 0.85, 1] } }}
    >
      <span
        className="absolute -left-[1.4%] -top-[1.4%] h-[2.8%] w-[2.8%] rounded-full"
        style={{ background: `radial-gradient(closest-side, ${color} 60%, transparent)` }}
      />
    </motion.span>
  )
}

export function AgentStage({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { amount: 0.3 })
  const reduceMotion = useReducedMotion()
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!inView || reduceMotion) return
    const id = window.setInterval(() => setTick((t) => t + 1), TICK_MS)
    return () => window.clearInterval(id)
  }, [inView, reduceMotion])

  const phase = tick % 4
  const turn = Math.floor(tick / 4)
  const active = turn % AGENTS.length
  const agent = AGENTS[active]
  const lapStart = active === 0 && phase === 0
  const lapEnd = active === AGENTS.length - 1 && phase === 3
  const receiptLit = !reduceMotion && active === 0 && phase <= 1 && turn > 0

  return (
    <div ref={ref} className={`relative mx-auto aspect-square w-full max-w-[580px] select-none ${className}`}>
      {/* soft light under the engine */}
      <div aria-hidden className="absolute left-1/2 top-1/2 h-[86%] w-[86%] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--gold)_17%,transparent),transparent)]" />

      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        <ellipse cx="50" cy="50" rx="39" ry="33" fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="0.25" strokeDasharray="0.8 1.4" />
        <path d={`M${TOP.x} ${TOP.y + 4.5}V${CENTER.y - 11}`} stroke="rgba(255,255,255,0.16)" strokeWidth="0.3" />
        <path d={`M${CENTER.x} ${CENTER.y + 11}V${BOTTOM.y - 4.5}`} stroke="rgba(242,178,51,0.35)" strokeWidth="0.3" strokeDasharray="0.9 1.1" />
        {AGENTS.map((a, i) => (
          <path
            key={a.slug}
            d={`M${CENTER.x} ${CENTER.y}L${a.x} ${a.y}`}
            stroke={i === active && !reduceMotion ? a.bright : 'rgba(255,255,255,0.13)'}
            strokeOpacity={i === active && !reduceMotion ? 0.7 : 1}
            strokeWidth={i === active && !reduceMotion ? 0.42 : 0.28}
            style={{ transition: 'stroke 300ms, stroke-width 300ms' }}
          />
        ))}
      </svg>
      {!reduceMotion && inView && (
        <>
          {lapStart && <Pulse key={`in-${tick}`} from={TOP} to={CENTER} color="#FFFFFF" />}
          {phase === 0 && <Pulse key={`out-${tick}`} from={CENTER} to={agent} color={agent.bright} />}
          {phase === 3 && <Pulse key={`back-${tick}`} from={agent} to={CENTER} color="var(--signal)" />}
          {lapEnd && <Pulse key={`pay-${tick}`} from={CENTER} to={BOTTOM} color="var(--gold)" />}
        </>
      )}

      {/* request */}
      <div className="absolute left-1/2 top-[6.5%] -translate-x-1/2 -translate-y-1/2">
        <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/15 bg-stage-2 px-3 py-1.5 text-[11px] font-medium text-white/85 sm:text-xs">
          <MessageSquareText className="h-3.5 w-3.5 text-white/60" aria-hidden /> A request comes in
        </span>
      </div>

      {/* engine core */}
      <div className="absolute left-1/2 top-1/2 flex h-[23%] w-[23%] -translate-x-1/2 -translate-y-1/2 items-center justify-center">
        <span aria-hidden className={`${inView ? 'animate-orbit' : ''} absolute inset-[-14%] rounded-full border border-dashed border-gold/40 [animation-duration:26s]`} />
        <span aria-hidden className={`absolute inset-0 rounded-[30%] border border-gold/60 ${reduceMotion || !inView ? '' : 'animate-ring'}`} />
        <motion.span
          className="relative flex h-full w-full flex-col items-center justify-center rounded-[30%] border border-gold/50 bg-stage-3 shadow-[0_0_44px_-6px_rgba(242,178,51,0.6)]"
          animate={!reduceMotion && phase === 3 ? { scale: [1, 1.07, 1] } : { scale: 1 }}
          transition={{ duration: 0.5 }}
        >
          <svg viewBox="0 0 32 32" className="h-[46%] w-[46%]" aria-hidden>
            <path d="M22.3 10.4a8.5 8.5 0 1 0 0 11.2" fill="none" stroke="#fff" strokeWidth="4.4" strokeLinecap="round" />
            <circle cx="23.4" cy="16" r="2.7" fill="var(--gold)" />
          </svg>
          <span className="mt-0.5 text-[9px] font-semibold tracking-wide text-gold sm:text-[11px]">Engine</span>
        </motion.span>
      </div>

      {/* agents */}
      {AGENTS.map((a, i) => {
        const isActive = i === active && !reduceMotion
        const state: AgentBotState = reduceMotion ? 'done' : isActive ? botState(phase) : 'idle'
        return (
          <div
            key={a.slug}
            className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
            style={{ left: `${a.x}%`, top: `${a.y}%` }}
          >
            <motion.div
              className="relative"
              animate={isActive ? { scale: 1.14, y: -3 } : { scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            >
              {isActive && (
                <span aria-hidden className="absolute inset-[-40%]" style={{ background: `radial-gradient(closest-side, ${a.bright}, transparent)`, opacity: 0.36 }} />
              )}
              <AgentBot accent={a.bright} glow={a.border} state={state} seed={i} still={!inView || !isActive} className="relative h-12 w-12 sm:h-[4.4rem] sm:w-[4.4rem]" />
            </motion.div>
            <span
              className="mt-0.5 whitespace-nowrap text-[10px] font-semibold sm:text-xs"
              style={{ color: isActive ? a.bright : 'rgba(255,255,255,0.62)', transition: 'color 300ms' }}
            >
              {a.name}
            </span>
          </div>
        )
      })}

      {/* receipt */}
      <div className="absolute left-1/2 top-[94%] -translate-x-1/2 -translate-y-1/2">
        <motion.span
          className="flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-semibold sm:text-xs"
          animate={
            receiptLit
              ? { backgroundColor: 'rgba(242,178,51,1)', color: '#14110A', borderColor: 'rgba(242,178,51,1)', scale: 1.06 }
              : { backgroundColor: 'rgba(242,178,51,0.1)', color: '#F2B233', borderColor: 'rgba(242,178,51,0.4)', scale: 1 }
          }
          transition={{ duration: 0.35 }}
        >
          <ReceiptText className="h-3.5 w-3.5" aria-hidden /> Signed receipt
        </motion.span>
      </div>

      {/* what is happening right now, in words */}
      <p className="absolute inset-x-0 -bottom-9 text-center font-mono text-[11px] text-white/55 sm:text-xs" aria-hidden>
        {reduceMotion ? 'engine and six agents' : (
          <>
            <span style={{ color: agent.bright }}>{agent.name}</span> · {PHASES[phase]}
          </>
        )}
      </p>
    </div>
  )
}
