import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { ArtImage } from '@/components/illustrations/ArtImage'
import { EASE_OUT } from '@/components/motion/ease'
import { brand } from '@/config/brand'
import type { WorkScene } from './workScene'

/** What the ready-made agents do; the line under the name cycles through these. */
const JOBS = ['read a web page', 'check an invoice', 'plan a deadline', 'write a post', 'answer a customer', 'teach a topic']
const JOB_MS = 2200
/** How long the name takes to land. */
const NAME_MS = 850

function CyclingJob() {
  const reduceMotion = useReducedMotion()
  const [i, setI] = useState(0)
  useEffect(() => {
    if (reduceMotion) return
    const id = window.setInterval(() => setI((n) => (n + 1) % JOBS.length), JOB_MS)
    return () => window.clearInterval(id)
  }, [reduceMotion])
  return (
    <span className="relative inline-grid overflow-hidden text-left align-bottom">
      {/* The longest line holds the width, so nothing beside it moves. */}
      <span className="invisible col-start-1 row-start-1 whitespace-nowrap">answer a customer.</span>
      <AnimatePresence initial={false}>
        <motion.span
          key={i}
          className="col-start-1 row-start-1 whitespace-nowrap text-gold-bright"
          initial={reduceMotion ? false : { y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-100%', opacity: 0 }}
          transition={{ duration: 0.45, ease: EASE_OUT }}
        >
          {JOBS[i]}.
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/**
 * The front door. One 3D scene, the name, and one thing to do: go in. A click
 * anywhere flies through the core and opens the home page.
 */
export function StartPage() {
  const navigate = useNavigate()
  const reduceMotion = useReducedMotion()
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<WorkScene | null>(null)
  const [still, setStill] = useState(false)
  const [sceneReady, setSceneReady] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const showStill = still || Boolean(reduceMotion)

  useEffect(() => {
    document.title = `${brand.name} · Start`
  }, [])

  useEffect(() => {
    if (reduceMotion) return
    let alive = true
    // The name lands first; only then is the scene built, so the two never compete.
    const settled = new Promise((done) => window.setTimeout(done, NAME_MS))
    Promise.all([import('./workScene'), settled])
      .then(async ([{ createWorkScene }]) => {
        if (!alive || !host.current) return
        scene.current = createWorkScene(host.current)
        await scene.current.ready
        if (alive) setSceneReady(true)
      })
      .catch(() => alive && setStill(true))
      // Fetched last, so the home page is there when the flight ends.
      .finally(() => alive && void import('@/pages/LandingPage'))
    return () => {
      alive = false
      scene.current?.dispose()
      scene.current = null
    }
  }, [reduceMotion])

  const enter = useCallback(() => {
    if (leaving) return
    setLeaving(true)
    const go = () => navigate('/home')
    if (scene.current && sceneReady) void scene.current.enter().then(go)
    else go()
  }, [leaving, navigate, sceneReady])

  return (
    <main onClick={enter} className="start-sky stage-scope relative isolate flex h-svh min-h-[560px] cursor-pointer flex-col overflow-hidden text-white">
      <div aria-hidden className="start-sun pointer-events-none absolute -z-10" />

      {/* The name stands behind the stage: the agents and their work pass in front of it. */}
      <motion.h1
        aria-label={brand.name}
        className="start-name pointer-events-none absolute inset-x-0 top-[7svh] z-0 text-center"
        animate={leaving ? { opacity: 0, scale: 1.12 } : { opacity: 1, scale: 1 }}
        transition={{ duration: 0.6 }}
      >
        {[...brand.name].map((ch, i) => (
          <span key={i} aria-hidden className="-mr-[0.07em] inline-block overflow-hidden pb-[0.08em] pr-[0.07em]">
            <span className="word-rise inline-block" style={{ animationDelay: `${0.05 + i * 0.035}s` }}>
              {ch}
            </span>
          </span>
        ))}
      </motion.h1>

      <div ref={host} aria-hidden className={`absolute inset-0 z-10 transition-opacity duration-500 ${sceneReady || showStill ? '' : 'opacity-0'}`}>
        {showStill && <ArtImage name="hero" eager className="absolute bottom-[18%] left-1/2 h-[56%] w-auto max-w-none -translate-x-1/2 object-contain" />}
      </div>

      <motion.div
        className="start-floor pointer-events-none relative z-20 mt-auto px-5 pb-8 pt-28 text-center sm:pb-10"
        initial={reduceMotion ? false : { opacity: 0, y: 24 }}
        animate={leaving ? { opacity: 0, y: 24 } : { opacity: 1, y: 0 }}
        transition={{ delay: leaving ? 0 : 0.2, duration: leaving ? 0.3 : 0.5, ease: EASE_OUT }}
      >
        <p className="font-brand text-base font-semibold leading-snug sm:text-[1.35rem]">
          Tell us your business. An agent will <br className="sm:hidden" />
          <CyclingJob />
        </p>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            enter()
          }}
          className="btn-gold group pointer-events-auto mt-6 h-14 cursor-pointer px-9 text-lg"
        >
          Enter {brand.name}
          <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" aria-hidden />
        </button>
      </motion.div>

      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-30 bg-stage"
        initial={{ opacity: 0 }}
        animate={{ opacity: leaving && !showStill ? [0, 0, 1] : 0 }}
        transition={{ duration: 0.9, times: [0, 0.7, 1] }}
      />
    </main>
  )
}
