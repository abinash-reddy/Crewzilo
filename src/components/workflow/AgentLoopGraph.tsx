import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AgentBot, type AgentBotState } from '@/components/illustrations/AgentBot'
import { PlaybackBar } from '@/components/landing/motionKit'
import { useLoopStep } from '@/components/landing/useLoopStep'

/*
 * The agent loop in ai-engine/app/execution/runner.py, drawn as the graph it
 * is: validate, call the model, run any tool it asked for, call the model
 * again, and stop when it answers in words. The example run is scripted; the
 * step names and the limits are the engine's own.
 */

type NodeId = 'start' | 'validate' | 'model' | 'decide' | 'tools' | 'output' | 'end'
type EdgeId = 'start-validate' | 'validate-model' | 'model-decide' | 'decide-tools' | 'tools-model' | 'decide-output' | 'output-end'

const EDGES: Record<EdgeId, string> = {
  'start-validate': 'M52 150H92',
  'validate-model': 'M228 150H270',
  'model-decide': 'M410 150H468',
  'decide-tools': 'M510 192V274H496',
  'tools-model': 'M356 274H340V180',
  'decide-output': 'M552 150H590',
  'output-end': 'M710 150H730',
}

interface Message {
  role: 'user' | 'assistant' | 'tool'
  text: string
}

interface Beat {
  short: string
  node: NodeId
  edge?: EdgeId
  title: string
  body: string
  /** How many of MESSAGES exist in the run's state at this point. */
  messages: number
  steps: number
  toolCalls: number
  bot: AgentBotState
}

const MESSAGES: Message[] = [
  { role: 'user', text: 'What is 18% GST on 42,500 rupees, and the total?' },
  { role: 'assistant', text: 'tool call → calculator("42500 * 0.18")' },
  { role: 'tool', text: '7650' },
  { role: 'assistant', text: 'GST is 7,650 rupees. The total is 50,150 rupees.' },
]

const BEATS: Beat[] = [
  {
    short: 'Start',
    node: 'start',
    title: 'The run starts',
    body: 'The engine receives the frozen agent version, the input, the granted tools and the limits. Nothing else can reach the model.',
    messages: 0,
    steps: 0,
    toolCalls: 0,
    bot: 'idle',
  },
  {
    short: 'Validate',
    node: 'validate',
    edge: 'start-validate',
    title: 'Validate configuration',
    body: 'Resolves the provider, the model and a usable key, and keeps only the tools this agent was granted. The input becomes the first message.',
    messages: 1,
    steps: 1,
    toolCalls: 0,
    bot: 'idle',
  },
  {
    short: 'Model 1',
    node: 'model',
    edge: 'validate-model',
    title: 'Model call 1',
    body: 'The model sees the system prompt, the messages so far and the tool descriptions. It can answer in words or ask for a tool.',
    messages: 1,
    steps: 2,
    toolCalls: 0,
    bot: 'thinking',
  },
  {
    short: 'Tool?',
    node: 'decide',
    edge: 'model-decide',
    title: 'It asked for a tool',
    body: 'The reply contains a tool call, so the loop continues. This one check is the whole decision: tool calls, or a final answer.',
    messages: 2,
    steps: 2,
    toolCalls: 0,
    bot: 'thinking',
  },
  {
    short: 'Tool',
    node: 'tools',
    edge: 'decide-tools',
    title: 'Tool: calculator',
    body: 'The engine runs the tool itself, with a timeout and an output cap. A tool the agent was not granted is refused and the model is told so.',
    messages: 3,
    steps: 3,
    toolCalls: 1,
    bot: 'tool',
  },
  {
    short: 'Model 2',
    node: 'model',
    edge: 'tools-model',
    title: 'Model call 2',
    body: 'The tool result is appended to the messages and the model is called again with everything so far.',
    messages: 3,
    steps: 4,
    toolCalls: 1,
    bot: 'thinking',
  },
  {
    short: 'Answer',
    node: 'decide',
    edge: 'model-decide',
    title: 'It answered in words',
    body: 'No tool calls this time, so the loop ends.',
    messages: 4,
    steps: 4,
    toolCalls: 1,
    bot: 'thinking',
  },
  {
    short: 'Result',
    node: 'output',
    edge: 'decide-output',
    title: 'Prepare result',
    body: 'Secrets are redacted, the text is cut to the output limit and saved in the agent’s response format.',
    messages: 4,
    steps: 5,
    toolCalls: 1,
    bot: 'done',
  },
  {
    short: 'End',
    node: 'end',
    edge: 'output-end',
    title: 'One final event',
    body: 'The run emits exactly one terminal event, "result" or "error", with its step count, tool calls and token usage when the provider reports it.',
    messages: 4,
    steps: 5,
    toolCalls: 1,
    bot: 'done',
  },
]

/** Limits of the public demo run (backend public.routes.ts). */
const LIMITS = { maxSteps: 8, maxToolCalls: 4, timeoutSeconds: 45 }

const ROLE_STYLE: Record<Message['role'], string> = {
  user: 'border-white/15 text-white/85',
  assistant: 'border-gold/40 text-gold-bright',
  tool: 'border-signal/40 text-signal',
}

function Box({ x, y, w, h, label, sub, active, visited }: { x: number; y: number; w: number; h: number; label: string; sub?: string; active: boolean; visited: boolean }) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx="14"
        fill={active ? '#221C0C' : 'var(--stage-2)'}
        stroke={active ? 'var(--gold)' : visited ? 'rgba(242,178,51,0.45)' : 'rgba(255,255,255,0.18)'}
        strokeWidth={active ? 2 : 1.2}
        style={{ transition: 'stroke 300ms, fill 300ms', filter: active ? 'drop-shadow(0 0 14px rgba(242,178,51,0.45))' : undefined }}
      />
      <text x={x + w / 2} y={y + (sub ? h / 2 - 3 : h / 2 + 5)} textAnchor="middle" fontSize="14" fontWeight="600" fill={active ? '#FFFFFF' : 'rgba(255,255,255,0.78)'}>
        {label}
      </text>
      {sub && (
        <text x={x + w / 2} y={y + h / 2 + 15} textAnchor="middle" fontSize="11" fill="rgba(255,255,255,0.5)" fontFamily="var(--font-mono)">
          {sub}
        </text>
      )}
    </g>
  )
}

function Graph({ beat, visited, reduceMotion }: { beat: Beat; visited: Set<NodeId>; reduceMotion: boolean }) {
  const is = (id: NodeId) => beat.node === id
  const dot = (id: NodeId) => (is(id) ? 'var(--gold)' : visited.has(id) ? 'rgba(242,178,51,0.55)' : 'rgba(255,255,255,0.3)')
  return (
    <svg viewBox="14 92 746 222" className="h-auto w-full" role="img" aria-label="Graph of the agent loop: start, validate configuration, model call, a check for tool calls that either runs a tool and returns to the model or continues to prepare result, then end.">
      <defs>
        <marker id="loop-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M1 1L9 5L1 9" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </marker>
      </defs>

      {(Object.entries(EDGES) as [EdgeId, string][]).map(([id, d]) => (
        <g key={id}>
          <path d={d} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.6" strokeLinejoin="round" markerEnd="url(#loop-arrow)" />
          {beat.edge === id && (
            <motion.path
              key={`${id}-${beat.short}`}
              d={d}
              fill="none"
              stroke="var(--gold)"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ filter: 'drop-shadow(0 0 6px rgba(242,178,51,0.8))' }}
              initial={reduceMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.7, ease: [0.5, 0, 0.2, 1] }}
            />
          )}
        </g>
      ))}

      <text x="520" y="240" fontSize="12" fill="rgba(255,255,255,0.6)">yes</text>
      <text x="561" y="141" fontSize="12" fill="rgba(255,255,255,0.6)">no</text>
      <text x="331" y="234" fontSize="12" fill="rgba(255,255,255,0.6)" textAnchor="end">again</text>

      <circle cx="40" cy="150" r="11" fill={dot('start')} style={{ transition: 'fill 300ms' }} />
      <text x="40" y="186" textAnchor="middle" fontSize="12" fill="rgba(255,255,255,0.55)">start</text>

      <Box x={92} y={122} w={136} h={56} label="Validate" sub="configuration" active={is('validate')} visited={visited.has('validate')} />
      <Box x={270} y={120} w={140} h={60} label="Model call" sub="provider adapter" active={is('model')} visited={visited.has('model')} />

      <path
        d="M510 108L552 150L510 192L468 150Z"
        fill={is('decide') ? '#221C0C' : 'var(--stage-2)'}
        stroke={is('decide') ? 'var(--gold)' : visited.has('decide') ? 'rgba(242,178,51,0.45)' : 'rgba(255,255,255,0.18)'}
        strokeWidth={is('decide') ? 2 : 1.2}
        strokeLinejoin="round"
        style={{ transition: 'stroke 300ms, fill 300ms', filter: is('decide') ? 'drop-shadow(0 0 14px rgba(242,178,51,0.45))' : undefined }}
      />
      <text x="510" y="147" textAnchor="middle" fontSize="12" fontWeight="600" fill="rgba(255,255,255,0.85)">Tool</text>
      <text x="510" y="162" textAnchor="middle" fontSize="12" fontWeight="600" fill="rgba(255,255,255,0.85)">calls?</text>

      <Box x={356} y={246} w={140} h={56} label="Run the tool" sub="granted tools only" active={is('tools')} visited={visited.has('tools')} />
      <Box x={590} y={122} w={120} h={56} label="Prepare" sub="result" active={is('output')} visited={visited.has('output')} />

      <circle cx="744" cy="150" r="11" fill="none" stroke={dot('end')} strokeWidth="2" style={{ transition: 'stroke 300ms' }} />
      <circle cx="744" cy="150" r="5.5" fill={dot('end')} style={{ transition: 'fill 300ms' }} />
      <text x="744" y="186" textAnchor="middle" fontSize="12" fill="rgba(255,255,255,0.55)">end</text>
    </svg>
  )
}

export function AgentLoopGraph() {
  const [paused, setPaused] = useState(false)
  const { ref, step, setStep, reduceMotion } = useLoopStep<HTMLDivElement>(BEATS.length, 3400, { paused, restAt: BEATS.length - 1 })
  const beat = BEATS[step]
  const visited = new Set<NodeId>(BEATS.slice(0, step + 1).map((b) => b.node))
  const select = (i: number) => {
    setStep(i)
    setPaused(true)
  }

  return (
    <div ref={ref}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        {/* the graph and the narration */}
        <div className="rounded-[28px] border border-white/10 bg-stage-2/60 p-5 sm:p-7">
          <div className="hidden md:block">
            <Graph beat={beat} visited={visited} reduceMotion={reduceMotion} />
          </div>
          {/* Small screens: the same beats as a list. */}
          <ol className="grid gap-1.5 md:hidden">
            {BEATS.map((b, i) => (
              <li key={b.short}>
                <button
                  type="button"
                  onClick={() => select(i)}
                  aria-current={i === step ? 'step' : undefined}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-[0.92rem] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                    i === step ? 'border-gold bg-gold/10 text-white' : i < step ? 'border-gold/30 text-white/70' : 'border-white/10 text-white/50'
                  }`}
                >
                  <span className="type-code w-5 text-white/45">{i + 1}</span>
                  {b.title}
                  {b.edge === 'tools-model' && <span className="type-code ml-auto text-signal">loops back</span>}
                </button>
              </li>
            ))}
          </ol>

          <div className="mt-5 flex items-start gap-4 border-t border-white/10 pt-5" aria-live="polite">
            <AgentBot accent="var(--gold)" glow="#FFE7A8" state={reduceMotion ? 'done' : beat.bot} className="h-14 w-14 shrink-0" />
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={step}
                className="min-h-[6.5rem] min-w-0"
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.28 }}
              >
                <h3 className="type-code !text-[0.95rem] font-semibold text-gold">{beat.title}</h3>
                <p className="mt-1.5 max-w-[62ch] text-[0.98rem] leading-relaxed text-white/75">{beat.body}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* the run's state */}
        <div className="flex flex-col rounded-[28px] border border-white/10 bg-stage-2/60 p-5 sm:p-7">
          <p className="text-[0.95rem] font-semibold text-white">State: the message list</p>
          <p className="mt-1 text-[13px] leading-relaxed text-white/55">
            All the loop remembers. Each turn sends the whole list to the model.
          </p>
          <ol className="mt-4 grid flex-1 content-start gap-2">
            <AnimatePresence initial={false}>
              {MESSAGES.slice(0, beat.messages).map((m, i) => (
                <motion.li
                  key={i}
                  layout={!reduceMotion}
                  initial={reduceMotion ? false : { opacity: 0, x: 14, scale: 0.97 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={reduceMotion ? undefined : { opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className={`rounded-xl border bg-stage px-3 py-2.5 ${ROLE_STYLE[m.role]}`}
                >
                  <span className="type-code block opacity-70">{m.role}</span>
                  <span className={`mt-0.5 block text-[0.88rem] leading-snug ${m.role === 'user' ? '' : 'font-mono !text-[0.8rem]'}`}>{m.text}</span>
                </motion.li>
              ))}
            </AnimatePresence>
            {beat.messages === 0 && <li className="rounded-xl border border-dashed border-white/15 px-3 py-4 text-center text-[13px] text-white/45">empty until the run is validated</li>}
          </ol>

          <dl className="mt-5 grid grid-cols-3 gap-2 border-t border-white/10 pt-4 text-center">
            {[
              { label: 'Steps', value: `${beat.steps} / ${LIMITS.maxSteps}` },
              { label: 'Tool calls', value: `${beat.toolCalls} / ${LIMITS.maxToolCalls}` },
              { label: 'Time limit', value: `${LIMITS.timeoutSeconds} s` },
            ].map((c) => (
              <div key={c.label} className="rounded-xl bg-white/[0.05] px-2 py-2.5">
                <dt className="text-[11.5px] text-white/55">{c.label}</dt>
                <dd className="type-code mt-0.5 !text-[0.92rem] font-semibold text-white tabular-nums">{c.value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-[12px] leading-relaxed text-white/45">Limits shown are those of the public demo run. Going over one ends the run with a clear error.</p>
        </div>
      </div>

      <div className="stage-reset mt-3 flex justify-center bg-transparent [&>div]:max-w-full">
        <PlaybackBar
          label="Agent loop"
          scenes={BEATS.map((b) => b.short)}
          step={step}
          onSelect={select}
          paused={paused || reduceMotion}
          onTogglePause={() => setPaused((p) => !p)}
        />
      </div>
      <p className="mt-3 text-center text-[13px] text-white/50">Scripted example of one run. The loop, step names and checks are the engine's.</p>
    </div>
  )
}
