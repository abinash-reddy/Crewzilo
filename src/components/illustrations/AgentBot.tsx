import { motion, useReducedMotion } from 'motion/react'

export type AgentBotState = 'idle' | 'thinking' | 'tool' | 'done'

interface AgentBotProps {
  /** Outline and antenna colour; one of the agent accents. */
  accent: string
  /** Eye colour. Defaults to a light tint that glows on the dark faceplate. */
  glow?: string
  state?: AgentBotState
  /** 'dark' sits on the stage, 'light' on a porcelain card. */
  tone?: 'dark' | 'light'
  className?: string
  /** Offsets the idle blink so a group of bots does not blink together. */
  seed?: number
  /** Holds the picture still, for example while it is scrolled out of view. */
  still?: boolean
}

const BOX = { transformBox: 'fill-box' as const, transformOrigin: 'center' as const }

/**
 * An agent, drawn as a small faceplate: antenna, visor, two eyes and a row of
 * status lights. It blinks while idle, scans while thinking, narrows its eyes
 * while a tool runs and smiles when the work is done. Decorative: the caller
 * supplies the accessible label.
 */
export function AgentBot({ accent, glow = '#FFFFFF', state = 'idle', tone = 'dark', className = 'h-16 w-16', seed = 0, still = false }: AgentBotProps) {
  const prefersReduced = useReducedMotion()
  const reduceMotion = prefersReduced || still
  const plate = tone === 'dark' ? '#1C1F27' : '#FFFFFF'
  const visor = tone === 'dark' ? '#0B0C10' : '#0F1115'
  const busy = state === 'thinking' || state === 'tool'
  const signal = 'var(--signal)'
  const eyeFill = state === 'tool' ? signal : glow

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      {/* antenna */}
      <path d="M32 12.5V6.5" stroke={accent} strokeWidth="2" strokeLinecap="round" />
      <motion.circle
        cx="32"
        cy="5"
        r="2.6"
        fill={busy ? 'var(--gold)' : accent}
        style={BOX}
        animate={busy && !reduceMotion ? { scale: [1, 1.7, 1], opacity: [1, 0.55, 1] } : { scale: 1, opacity: 1 }}
        transition={busy && !reduceMotion ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
      />

      {/* ears */}
      <rect x="6.5" y="26" width="3.5" height="10" rx="1.75" fill={accent} opacity="0.75" />
      <rect x="54" y="26" width="3.5" height="10" rx="1.75" fill={accent} opacity="0.75" />

      {/* faceplate */}
      <rect x="10" y="12.5" width="44" height="39" rx="13" fill={plate} stroke={accent} strokeWidth="2" />
      <rect x="15.5" y="21" width="33" height="15.5" rx="7.75" fill={visor} />

      {/* eyes */}
      {state === 'done' ? (
        <g fill="none" stroke={glow} strokeWidth="2.4" strokeLinecap="round">
          <motion.path d="M22.5 30.5q3-4.4 6 0" initial={reduceMotion ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3 }} />
          <motion.path d="M35.5 30.5q3-4.4 6 0" initial={reduceMotion ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3, delay: 0.06 }} />
        </g>
      ) : (
        <motion.g
          animate={state === 'thinking' && !reduceMotion ? { x: [-2.6, 2.6, -2.6] } : { x: 0 }}
          transition={state === 'thinking' && !reduceMotion ? { duration: 1.5, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.25 }}
        >
          {[23.2, 36.2].map((x) => (
            <motion.rect
              key={x}
              x={x}
              y="25.2"
              width="4.6"
              height="7.2"
              rx="2.3"
              fill={eyeFill}
              style={BOX}
              animate={
                reduceMotion
                  ? { scaleY: 1 }
                  : state === 'tool'
                    ? { scaleY: 0.42 }
                    : state === 'idle'
                      ? { scaleY: [1, 1, 0.1, 1, 1] }
                      : { scaleY: 1 }
              }
              transition={
                state === 'idle' && !reduceMotion
                  ? { duration: 4.2, times: [0, 0.9, 0.94, 0.98, 1], repeat: Infinity, delay: (seed % 7) * 0.55 }
                  : { duration: 0.2 }
              }
            />
          ))}
        </motion.g>
      )}

      {/* status lights */}
      {[26, 32, 38].map((cx, i) => (
        <motion.circle
          key={cx}
          cx={cx}
          cy="43.6"
          r="1.6"
          fill={busy ? signal : state === 'done' ? accent : tone === 'dark' ? '#3A3F4C' : '#C3C8D3'}
          animate={busy && !reduceMotion ? { opacity: [0.25, 1, 0.25] } : { opacity: 1 }}
          transition={busy && !reduceMotion ? { duration: 0.9, repeat: Infinity, delay: i * 0.16 } : { duration: 0.2 }}
        />
      ))}
    </svg>
  )
}
