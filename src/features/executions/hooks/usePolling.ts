import { useEffect, useRef } from 'react'

/**
 * Gentle polling delay: starts at `base`, grows 1.5x per consecutive poll up
 * to `max`, so a long run is checked less and less often. Errors back off
 * twice as fast.
 */
export function nextPollDelay(attempt: number, { base = 1_500, max = 10_000, failed = false } = {}): number {
  const growth = failed ? 2 : 1.5
  return Math.min(max, Math.round(base * growth ** Math.max(0, attempt)))
}

/**
 * Runs `tick` repeatedly while `active`. `tick` resolves to `false` to stop
 * (e.g. the execution reached a terminal state). Pauses while the tab is
 * hidden and resumes immediately when it becomes visible again.
 */
export function usePolling(tick: () => Promise<boolean>, active: boolean, options: { base?: number; max?: number } = {}) {
  const tickRef = useRef(tick)
  useEffect(() => {
    tickRef.current = tick
  }, [tick])
  const { base, max } = options

  useEffect(() => {
    if (!active) return
    let cancelled = false
    let timer: number | undefined
    let attempt = 0

    const schedule = (failed: boolean) => {
      if (cancelled) return
      timer = window.setTimeout(run, nextPollDelay(attempt++, { base, max, failed }))
    }
    const run = async () => {
      if (cancelled) return
      if (typeof document !== 'undefined' && document.hidden) {
        schedule(false)
        return
      }
      try {
        const keepGoing = await tickRef.current()
        if (keepGoing) schedule(false)
      } catch {
        schedule(true)
      }
    }
    const onVisible = () => {
      if (typeof document !== 'undefined' && !document.hidden && !cancelled) {
        window.clearTimeout(timer)
        attempt = 0
        void run()
      }
    }
    schedule(false)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [active, base, max])
}
