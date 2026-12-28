import { useEffect, useRef, useState } from 'react'
import { useInView, useReducedMotion } from 'motion/react'

/**
 * Cycles 0..count-1 every `ms` while the element is on screen. Stops when the
 * visitor prefers reduced motion (then it rests on `restAt`, default last step)
 * or when `paused` is true.
 */
export function useLoopStep<T extends Element = HTMLDivElement>(count: number, ms: number, opts: { paused?: boolean; restAt?: number } = {}) {
  const ref = useRef<T>(null)
  const inView = useInView(ref, { amount: 0.35 })
  const reduceMotion = useReducedMotion()
  const [step, setStepRaw] = useState(0)
  const [chosen, setChosen] = useState(false)
  const running = inView && !reduceMotion && !opts.paused

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setStepRaw((s) => (s + 1) % count), ms)
    return () => window.clearInterval(id)
  }, [running, count, ms])

  // A scene the visitor picked always wins over the reduced-motion resting step.
  const setStep = (i: number) => {
    setChosen(true)
    setStepRaw(i)
  }
  const shown = reduceMotion && !chosen ? (opts.restAt ?? count - 1) : step
  return { ref, step: shown, setStep, reduceMotion: Boolean(reduceMotion) }
}
