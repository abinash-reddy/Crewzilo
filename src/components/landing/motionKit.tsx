import { useEffect, useState, type ReactNode } from 'react'
import { useReducedMotion } from 'motion/react'
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react'

/** Reveals `text` character by character. Remount (via `key`) to restart. */
export function TypeText({ text, speed = 22, className = '' }: { text: string; speed?: number; className?: string }) {
  const reduceMotion = useReducedMotion()
  const [count, setCount] = useState(reduceMotion ? text.length : 0)

  // Progress comes from the clock, not from counting ticks: when the page is
  // busy the text catches up instead of falling behind.
  useEffect(() => {
    if (reduceMotion) return
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const next = Math.min(text.length, Math.floor((now - start) / speed))
      setCount(next)
      if (next < text.length) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [text, speed, reduceMotion])

  return (
    <span className={className}>
      {text.slice(0, count)}
      {count < text.length && <span aria-hidden className="ml-px inline-block h-[1em] w-[2px] translate-y-[2px] animate-pulse bg-forge" />}
    </span>
  )
}

/** App-window frame used by every product mockup on the landing page. */
export function MockWindow({ title, icon, children, className = '' }: { title: string; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-[20px] border border-line bg-white shadow-[0_30px_60px_-30px_rgba(14,19,48,0.35)] ${className}`}>
      <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
        <span aria-hidden className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-line" />
          <span className="h-2.5 w-2.5 rounded-full bg-line" />
          <span className="h-2.5 w-2.5 rounded-full bg-line" />
        </span>
        <span className="ml-1 flex min-w-0 items-center gap-2 truncate text-[13px] font-semibold text-ink">
          {icon}
          {title}
        </span>
      </div>
      {children}
    </div>
  )
}

/** Playback controls for a scripted mockup: pause, previous, next and scene tabs. */
export function PlaybackBar({
  scenes,
  step,
  onSelect,
  paused,
  onTogglePause,
  label,
}: {
  scenes: readonly string[]
  step: number
  onSelect: (i: number) => void
  paused: boolean
  onTogglePause: () => void
  label: string
}) {
  const btn =
    'flex h-7 w-7 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-mist hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forge'
  return (
    <div role="group" aria-label={`${label} demo controls`} className="mt-3 flex items-center gap-1 rounded-full border border-line bg-white px-2 py-1.5">
      <button type="button" className={btn} onClick={onTogglePause} aria-label={paused ? 'Play demo' : 'Pause demo'}>
        {paused ? <Play className="h-3.5 w-3.5" aria-hidden /> : <Pause className="h-3.5 w-3.5" aria-hidden />}
      </button>
      <button type="button" className={btn} onClick={() => onSelect((step - 1 + scenes.length) % scenes.length)} aria-label="Previous scene">
        <SkipBack className="h-3.5 w-3.5" aria-hidden />
      </button>
      <button type="button" className={btn} onClick={() => onSelect((step + 1) % scenes.length)} aria-label="Next scene">
        <SkipForward className="h-3.5 w-3.5" aria-hidden />
      </button>
      <span aria-hidden className="mx-1.5 h-4 w-px bg-line" />
      <div className="flex min-w-0 gap-1 overflow-x-auto">
        {scenes.map((scene, i) => (
          <button
            key={scene}
            type="button"
            onClick={() => onSelect(i)}
            aria-pressed={i === step}
            className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forge ${
              i === step ? 'bg-forge text-on-primary' : 'text-ink-soft hover:text-ink'
            }`}
          >
            {scene}
          </button>
        ))}
      </div>
    </div>
  )
}
