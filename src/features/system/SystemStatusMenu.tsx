import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { useSystemStatus } from './useSystemStatus'

/** Top-bar indicator: whether agents can run right now, with details on click. */
export function SystemStatusMenu() {
  const { ready, services, problem } = useSystemStatus()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const label = ready === null ? 'Checking' : ready ? 'All systems on' : 'Needs attention'
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`System status: ${label}`}
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-medium text-ink hover:border-ink"
      >
        <span
          aria-hidden
          className={cn('h-2 w-2 rounded-full', ready === null ? 'bg-slate-300' : ready ? 'bg-live' : 'bg-wait')}
        />
        <span className="hidden md:inline">{label}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 w-72 rounded-2xl border border-line bg-white p-2 shadow-soft">
          <ul>
            {services.map((s) => (
              <li key={s.id} className="flex items-start gap-3 rounded-xl px-3 py-2">
                <span aria-hidden className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', s.ok ? 'bg-live' : 'bg-wait')} />
                <span className="min-w-0 text-sm">
                  <span className="block font-medium text-ink">{s.label}</span>
                  <span className="block text-xs text-ink-soft">{s.detail}</span>
                </span>
              </li>
            ))}
          </ul>
          {problem && <p className="mt-1 rounded-xl bg-wait-soft px-3 py-2 text-xs leading-relaxed text-wait">{problem}</p>}
        </div>
      )}
    </div>
  )
}
